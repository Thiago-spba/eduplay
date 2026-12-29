#!/usr/bin/env python3
"""Gera public/icons/badge-96.png: silhueta monocromática do símbolo
do EduPlay para o badge da notificação push (Android tinge o badge;
precisa ser uma cor só sobre transparente). Derivado do icon-512,
sem a palavra "eduplay" (ilegível em tamanho pequeno).
Gerado no build (scripts/gerar-imagens.mjs), como os cards."""
from PIL import Image
import os

raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
origem = os.path.join(raiz, "public", "icons", "icon-512.png")
destino = os.path.join(raiz, "public", "icons", "badge-96.png")

im = Image.open(origem).convert("RGBA")
px = im.load()
out = Image.new("RGBA", im.size, (255, 255, 255, 0))
op = out.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b, a = px[x, y]
        # verde do logo: canal verde alto e bem acima do vermelho
        if g > 120 and g - r > 40:
            op[x, y] = (255, 255, 255, 255)

# Só o símbolo (parte de cima), sem a palavra.
simbolo = out.crop((0, 0, im.width, int(im.height * 0.55)))
simbolo = simbolo.crop(simbolo.getbbox())
lado = max(simbolo.size)
quadro = Image.new("RGBA", (lado, lado), (255, 255, 255, 0))
quadro.alpha_composite(
    simbolo, ((lado - simbolo.width) // 2, (lado - simbolo.height) // 2)
)
# Respiro de ~14% de cada lado: o Android recorta o badge em
# círculo pequeno e a silhueta encostada na borda perde as pontas.
interno = 68
saida = Image.new("RGBA", (96, 96), (255, 255, 255, 0))
saida.alpha_composite(
    quadro.resize((interno, interno), Image.LANCZOS),
    ((96 - interno) // 2, (96 - interno) // 2),
)
saida.save(destino)
print(f"[badge] {destino} gerado")
