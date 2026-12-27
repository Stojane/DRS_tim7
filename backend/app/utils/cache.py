"""Keš u Redis-u za podatke koji su isti za sve korisnike.

Primer:
    items = cache_get(POPULAR_LOCATIONS_KEY)
    if items is None:
        items = ...  # upit nad bazom
        cache_set(POPULAR_LOCATIONS_KEY, items, RANKINGS_TTL)

Lični podaci (npr. da li je lokacija korisniku omiljena) ne smeju u keš.
"""
import json
import logging

from redis.exceptions import RedisError, WatchError

from ..extensions import get_redis

POPULAR_LOCATIONS_KEY = "cache:popular_locations"
TOP_AUTHORS_KEY = "cache:top_authors"
RANKINGS_VERSION_KEY = "cache:rankings_version"

# Keš se briše pri svakoj izmeni, a TTL je osiguranje ako se neka izmena propusti.
RANKINGS_TTL = 10 * 60


def cache_get(key):
    """Vraća sačuvane podatke ili None ako ih nema, istekli su ili nisu ispravan JSON."""
    value = get_redis().get(key)

    if value is None:
        return None

    try:
        return json.loads(value)
    except ValueError:
        get_redis().delete(key)
        return None


def cache_set(key, data, ttl, *, client=None):
    """Čuva podatke kao JSON na ttl sekundi."""
    redis = get_redis() if client is None else client
    redis.set(key, json.dumps(data, ensure_ascii=False), ex=ttl)


def cached_ranking(key, load):
    """Učitaj rang-listu i upiši je samo ako tokom upita nije bilo izmene."""
    items = None
    try:
        with get_redis().pipeline() as transaction:
            transaction.watch(RANKINGS_VERSION_KEY)
            items = cache_get(key)
            if items is not None:
                return items

            items = load()
            transaction.multi()
            cache_set(key, items, RANKINGS_TTL, client=transaction)
            transaction.execute()
    except WatchError:
        # Ovaj zahtev može vratiti rezultat upita, a sledeći ponovo čita bazu.
        pass
    except RedisError:
        logging.getLogger(__name__).warning("Redis keš rang-liste nije dostupan.", exc_info=True)

    return items if items is not None else load()


def invalidate_rankings():
    """Briše obe rang-liste. Zove se posle db.session.commit() kad se promeni
    lokacija, ocena, omiljene ili podaci autora."""
    try:
        with get_redis().pipeline() as transaction:
            transaction.incr(RANKINGS_VERSION_KEY)
            transaction.delete(POPULAR_LOCATIONS_KEY, TOP_AUTHORS_KEY)
            transaction.execute()
    except RedisError:
        logging.getLogger(__name__).warning("Brisanje keša rang-listi nije uspelo.", exc_info=True)
