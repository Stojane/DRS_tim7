"""Keš u Redis-u za podatke koji su isti za sve korisnike.

Primer:
    items = cache_get(POPULAR_LOCATIONS_KEY)
    if items is None:
        items = ...  # upit nad bazom
        cache_set(POPULAR_LOCATIONS_KEY, items, RANKINGS_TTL)

Lični podaci (npr. da li je lokacija korisniku omiljena) ne smeju u keš.
"""
import json

from ..extensions import get_redis

POPULAR_LOCATIONS_KEY = "cache:popular_locations"
TOP_AUTHORS_KEY = "cache:top_authors"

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


def cache_set(key, data, ttl):
    """Čuva podatke kao JSON na ttl sekundi."""
    get_redis().set(key, json.dumps(data, ensure_ascii=False), ex=ttl)


def invalidate_rankings():
    """Briše obe rang-liste. Zove se posle db.session.commit() kad se promeni
    lokacija, ocena, omiljene ili podaci autora."""
    get_redis().delete(POPULAR_LOCATIONS_KEY, TOP_AUTHORS_KEY)
