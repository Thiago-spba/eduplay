# Gera public/og-card-v3.jpg a partir do centro do og-card-v2.jpg,
# com promessa concreta, "5 dias úteis grátis" e garantia como ela é
# (30 dias, condições nos Termos) — sem "resultado garantido".
# Uso: python3 scripts/gerar-og-card.py  (requer Pillow e DejaVu)
#
# Margem segura (2026-12-28): nenhum texto encosta na borda nem na
# imagem central. Cada linha é medida com a fonte real e a fonte
# encolhe até caber na coluna — letra cortada no WhatsApp, nunca.
from PIL import Image, ImageDraw, ImageFont

src = Image.open("public/og-card-v2.jpg").convert("RGB")
centro = src.crop((330, 0, 880, 630)).resize((550, 630))
img = Image.new("RGB", (1200, 630), (4, 61, 46))
img.paste(centro, (325, 0))
d = ImageDraw.Draw(img)
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

MARGEM = 56
COL_ESQ = 325 - MARGEM - 24   # coluna esquerda, sem encostar na imagem
COL_DIR_X = 899
COL_DIR = 1200 - MARGEM - COL_DIR_X


def fonte_que_cabe(caminho, tamanho, linhas, largura_max):
    while tamanho > 16:
        fonte = ImageFont.truetype(caminho, tamanho)
        if all(d.textlength(l, font=fonte) <= largura_max for l in linhas):
            return fonte
        tamanho -= 2
    return ImageFont.truetype(caminho, tamanho)


def texto(x, y, linhas, caminho, tamanho, cor, largura_max, esp=8):
    fonte = fonte_que_cabe(caminho, tamanho, linhas, largura_max)
    for l in linhas:
        d.text((x, y), l, font=fonte, fill=cor)
        y += fonte.size + esp
    return y


texto(MARGEM, 66, ["Missões em dias", "de aula, do 6º", "ao 9º ano,"], B, 38, (255, 255, 255), COL_ESQ, 10)
texto(MARGEM, 172, ["no celular —"], B, 38, (110, 231, 183), COL_ESQ, 10)
texto(MARGEM, 262, ["e você recebe o", "resumo do que", "seu filho aprendeu."], R, 29, (220, 245, 235), COL_ESQ)
texto(COL_DIR_X, 66, ["Depois, a partir de"], R, 30, (220, 245, 235), COL_DIR)
texto(COL_DIR_X, 108, ["R$ 20"], B, 68, (255, 255, 255), COL_DIR)
texto(COL_DIR_X, 190, ["por mês"], R, 30, (220, 245, 235), COL_DIR)
texto(COL_DIR_X, 296, ["Garantia de", "30 dias —", "condições nos", "Termos de Uso"], R, 27, (253, 224, 130), COL_DIR, 7)
d.rounded_rectangle([392, 514, 808, 596], radius=41, fill=(249, 115, 22))
t = "5 dias úteis grátis, sem cartão"
f = fonte_que_cabe(B, 32, [t], 808 - 392 - 64)
d.text((600 - d.textlength(t, font=f) / 2, 555 - f.size / 2), t, font=f, fill=(255, 255, 255))
img.save("public/og-card-v3.jpg", quality=88)
print("public/og-card-v3.jpg gerado")
