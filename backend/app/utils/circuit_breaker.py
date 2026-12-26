"""Circuit breaker: prestaje da poziva spoljni API dok on ne radi.

    CLOSED     API se poziva normalno. Posle 3 uzastopne greške -> OPEN
    OPEN       API se ne poziva 60 sekundi. Zatim -> HALF_OPEN
    HALF_OPEN  propušta se jedan probni poziv. Uspeh -> CLOSED, greška -> OPEN

Ključevi u Redis-u, za name="weather":
    weather:cb:state       trenutno stanje
    weather:cb:generation  redni broj stanja, povećava se pri svakoj promeni
    weather:cb:failures    broj uzastopnih grešaka
    weather:cb:wait        dok postoji, nema novih poziva (TTL): 60 sekundi posle
                           otvaranja, odnosno dok traje probni poziv

Svaki poziv dobija dozvolu: redni broj stanja u kom je krenuo. Ako se stanje u
međuvremenu promeni, broj više nije isti i zakasneli rezultat se ne računa.
"""
from flask import current_app

from ..extensions import get_redis

CLOSED = "CLOSED"
OPEN = "OPEN"
HALF_OPEN = "HALF_OPEN"

MAX_FAILURES = 3
OPEN_SECONDS = 60
# Duže od najdužeg poziva API-ja (TOTAL_TIMEOUT u weather.py). Ako server stane
# usred probnog poziva, ključ sam istekne i sledeći zahtev dobija novu probu.
PROBE_SECONDS = 15


class CircuitBreaker:
    def __init__(self, name):
        self.state_key = f"{name}:cb:state"
        self.generation_key = f"{name}:cb:generation"
        self.failures_key = f"{name}:cb:failures"
        self.wait_key = f"{name}:cb:wait"

    def allow_request(self):
        """Vraća dozvolu za poziv API-ja, ili None ako API ne sme da se pozove."""

        def step(pipe):
            state, generation = self._read(pipe)

            if state == CLOSED:
                return generation, None

            if pipe.exists(self.wait_key):
                return None, None

            pipe.multi()
            self._change_state(pipe, HALF_OPEN)
            pipe.set(self.wait_key, 1, ex=PROBE_SECONDS)
            return generation + 1, f"{state} -> {HALF_OPEN}"

        return self._transaction(step)

    def record_success(self, permit):
        def step(pipe):
            state, generation = self._read(pipe)

            if generation != permit:
                return None, None  # zakasneli rezultat

            pipe.multi()
            pipe.delete(self.failures_key, self.wait_key)
            if state == CLOSED:
                return None, None

            self._change_state(pipe, CLOSED)
            return None, f"{state} -> {CLOSED}"

        self._transaction(step)

    def record_failure(self, permit):
        def step(pipe):
            state, generation = self._read(pipe)
            failures = int(pipe.get(self.failures_key) or 0) + 1

            if generation != permit:
                return None, None  # zakasneli rezultat

            pipe.multi()
            if state != HALF_OPEN and failures < MAX_FAILURES:
                pipe.set(self.failures_key, failures)
                return None, None

            self._change_state(pipe, OPEN)
            pipe.set(self.wait_key, 1, ex=OPEN_SECONDS)
            pipe.delete(self.failures_key)
            return None, f"{state} -> {OPEN}"

        self._transaction(step)

    def _transaction(self, step):
        """Čitanje i upis kao jedna celina (Redis WATCH/MULTI/EXEC).

        Ako drugi zahtev u međuvremenu promeni neki od ključeva, Redis odbija upis
        i step se izvršava ponovo, sa novim vrednostima. step vraća rezultat i opis
        promene stanja, koji se ispisuje tek kad je upis uspeo.
        """
        result, change = get_redis().transaction(
            step,
            self.state_key, self.generation_key, self.failures_key, self.wait_key,
            value_from_callable=True,
        )

        if change:
            current_app.logger.warning("Circuit breaker: %s", change)

        return result

    def _read(self, pipe):
        state = pipe.get(self.state_key) or CLOSED
        generation = int(pipe.get(self.generation_key) or 0)
        return state, generation

    def _change_state(self, pipe, new_state):
        pipe.set(self.state_key, new_state)
        pipe.incr(self.generation_key)
