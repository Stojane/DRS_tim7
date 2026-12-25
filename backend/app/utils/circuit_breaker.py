"""Circuit breaker: prestaje da poziva spoljni API dok on ne radi.

    CLOSED     API se poziva normalno. Posle 3 uzastopne greške -> OPEN
    OPEN       API se ne poziva 60 sekundi. Zatim -> HALF_OPEN
    HALF_OPEN  propušta se jedan probni poziv. Uspeh -> CLOSED, greška -> OPEN

Ključevi u Redis-u, za name="weather":
    weather:cb:state      trenutno stanje
    weather:cb:failures   broj uzastopnih grešaka
    weather:cb:wait       postoji 60 sekundi posle otvaranja (TTL)
    weather:cb:probe      postoji dok traje probni poziv (TTL 10 sekundi)
"""
from flask import current_app

from ..extensions import get_redis

CLOSED = "CLOSED"
OPEN = "OPEN"
HALF_OPEN = "HALF_OPEN"

MAX_FAILURES = 3
OPEN_SECONDS = 60
# Duže od timeout-a API-ja (3 + 5 s). Ako server stane usred probe, ključ sam istekne.
PROBE_SECONDS = 10


class CircuitBreaker:
    def __init__(self, name):
        self.state_key = f"{name}:cb:state"
        self.failures_key = f"{name}:cb:failures"
        self.wait_key = f"{name}:cb:wait"
        self.probe_key = f"{name}:cb:probe"

    def get_state(self):
        return get_redis().get(self.state_key) or CLOSED

    def allow_request(self):
        """Da li API sme da se pozove. Zove se pre svakog poziva."""
        redis = get_redis()

        if self.get_state() == CLOSED:
            return True

        if redis.exists(self.wait_key):
            return False

        # 60 sekundi je prošlo. NX upisuje ključ samo ako ne postoji, pa od više
        # istovremenih zahteva samo jedan dobija dozvolu za probni poziv.
        if not redis.set(self.probe_key, 1, nx=True, ex=PROBE_SECONDS):
            return False

        self._change_state(HALF_OPEN)
        return True

    def record_success(self):
        self._change_state(CLOSED)
        get_redis().delete(self.failures_key, self.wait_key, self.probe_key)

    def record_failure(self):
        state = self.get_state()

        if state == OPEN:
            return  # zakasnela greška poziva koji je krenuo pre otvaranja

        failures = get_redis().incr(self.failures_key)

        if state == HALF_OPEN or failures >= MAX_FAILURES:
            get_redis().set(self.wait_key, 1, ex=OPEN_SECONDS)
            self._change_state(OPEN)

    def _change_state(self, new_state):
        old_state = self.get_state()
        get_redis().set(self.state_key, new_state)

        if new_state != old_state:
            current_app.logger.warning("Circuit breaker: %s -> %s", old_state, new_state)
