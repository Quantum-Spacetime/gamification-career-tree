"""Regenerate the original ASTRA nebula. Requires NumPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

width, height = 1536, 1024
rng = np.random.default_rng(42)
y, x = np.mgrid[0:height, 0:width].astype(np.float32)
x, y = x / width, y / height

def turbulence():
    field = np.zeros((height, width))
    for scale, weight in [(5,.36),(11,.28),(23,.19),(48,.10),(96,.055),(200,.026),(450,.014)]:
        grid = rng.integers(0, 256, (scale, int(scale*1.5)), dtype=np.uint8)
        field += weight * np.asarray(Image.fromarray(grid).resize((width,height),Image.Resampling.BICUBIC))/255
    return field

cloud, dust, lace = turbulence(), turbulence(), turbulence()
lane = y - (.77 - .55*x + .17*(cloud-.5))
mass = np.exp(-(lane/.21)**2) * np.exp(-((x-.59)/.52)**2)
knots = np.maximum(0,(cloud-.31)*2.65)**1.85 * mass
filaments = np.maximum(0,1-np.abs(dust-.55)*7)**4 * knots * (.3+lace)
blue = np.exp(-((x-.68)/.41)**2)
warm = np.exp(-((x-.38)/.3)**2)
rgb = np.stack([
    6 + knots*(30+warm*25) + filaments*23,
    7 + knots*(25+blue*19) + filaments*22,
    16 + knots*(58+blue*47) + filaments*42,
],axis=-1)
veil = np.exp(-((x-.48)/.7)**2-((y-.5)/.65)**2)
rgb *= (.55+veil*.45)[...,None]
Image.fromarray(np.uint8(np.clip(rgb,0,255))).filter(ImageFilter.GaussianBlur(.4)).save(Path(__file__).resolve().parents[1]/'public/nebula.webp',quality=86)
