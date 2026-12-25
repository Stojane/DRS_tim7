"""Svi modeli se importuju ovde, da bi ih db.create_all() video.
Kad napravis novi model (npr. Location), dodaj ga u ovaj fajl."""
from .user import Gender, Role, User  # noqa: F401
from .location import Difficulty, Location  # noqa: F401
from .favorite import Favorite  # noqa: F401
from .rating import Rating  # noqa: F401
from .author_request import AuthorRequest, AuthorRequestStatus  # noqa: F401

from .comment import Comment  # noqa: F401
from .catch import Catch  # noqa: F401
from .follow import Follow  # noqa: F401
