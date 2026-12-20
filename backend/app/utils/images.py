from io import BytesIO
from warnings import catch_warnings, simplefilter

from PIL import Image

MAX_IMAGE_SIZE = 5 * 1024 * 1024
IMAGE_TYPES = {"JPEG": "image/jpeg", "PNG": "image/png"}


def image_type(content):
    try:
        with catch_warnings():
            simplefilter("error", Image.DecompressionBombWarning)

            with Image.open(BytesIO(content), formats=list(IMAGE_TYPES)) as image:
                mimetype = IMAGE_TYPES[image.format]
                image.verify()

            with Image.open(BytesIO(content), formats=list(IMAGE_TYPES)) as image:
                image.load()

            return mimetype

    except (OSError, ValueError, SyntaxError,
            Image.DecompressionBombError, Image.DecompressionBombWarning):
        return None