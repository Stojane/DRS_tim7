from io import BytesIO
from warnings import catch_warnings, simplefilter

from PIL import Image

MAX_IMAGE_SIZE = 5 * 1024 * 1024
IMAGE_FORMATS = ("JPEG", "PNG")
# MPO je JPEG sa više slika u jednom fajlu, prave ga neki telefoni.
IMAGE_TYPES = {"JPEG": "image/jpeg", "MPO": "image/jpeg", "PNG": "image/png"}


def image_type(content):
    try:
        with catch_warnings():
            simplefilter("error", Image.DecompressionBombWarning)

            with Image.open(BytesIO(content), formats=IMAGE_FORMATS) as image:
                mimetype = IMAGE_TYPES[image.format]
                image.verify()

            with Image.open(BytesIO(content), formats=IMAGE_FORMATS) as image:
                image.load()

            return mimetype

    except (OSError, ValueError, SyntaxError,
            Image.DecompressionBombError, Image.DecompressionBombWarning):
        return None