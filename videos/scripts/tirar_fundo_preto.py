"""Tira o fundo preto de uma arte (JPEG) mantendo as partes escuras de dentro.

Só fica transparente o preto ligado às bordas da imagem (preenchimento a
partir das bordas); painéis escuros cercados pela moldura continuam opacos.
A borda recebe uma transição suave.
Uso: tirar_fundo_preto.py <entrada> <saida.png>
"""
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1:3]
rgb = np.asarray(Image.open(src).convert("RGB")).astype(int)
dark = rgb.max(axis=2) < 38
labels, _ = ndimage.label(dark)
border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
bg = np.isin(labels, list(border))
alpha = Image.fromarray(((~bg) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
rgba = np.dstack([rgb.astype(np.uint8), np.asarray(alpha)])
img = Image.fromarray(rgba)
img = img.crop(img.getbbox())
img.save(out)
print(img.size)
