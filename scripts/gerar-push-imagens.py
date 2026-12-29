#!/usr/bin/env python3
"""Gera as imagens largas das notificações push do EduPlay.

Android mostra a imagem grande da notificação expandida numa faixa
larga. Reaproveitar o card quadrado de compartilhamento (1080x1080)
fazia o sistema cortar o topo e a base — foi o que Thiago viu em
28/12/2026 ("...aprendeu hoje?" cortado). Estas artes nascem em
1200x600 (2:1), com todo texto e desenho principal dentro da margem
segura, uma para cada tipo de aviso. Nenhum nome ou número é
desenhado: nome e contagens reais vão no título/corpo do push.

Saída: public/push/*.jpg + public/icons/icon-push-512.png.
Uso: python3 scripts/gerar-push-imagens.py (requer Pillow).
"""

import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SS = 2  # supersampling
W, H = 1200, 600
# Margem segura generosa: nada importante fora daqui, mesmo se o
# aparelho recortar um pouco as bordas da faixa.
MARGEM_X = 96
MARGEM_Y = 64

VERDE_TOPO = (3, 43, 32)
VERDE_BASE = (8, 84, 58)
VERDE_CLARO = (110, 231, 183)
MENTA = (216, 243, 230)
BRANCO = (255, 255, 255)
AMARELO = (253, 224, 130)
OURO = (245, 197, 66)
LARANJA = (249, 115, 22)
FOLHA_LUZ = (129, 199, 132)
FOLHA = (76, 175, 80)
FOLHA_SOMBRA = (46, 125, 50)
AZUL = (96, 165, 250)
ROSA = (249, 168, 212)

# tipo -> (arquivo, título, subtítulo, cor de destaque)
ARTES = {
    "teste": ("teste.jpg", "Avisos funcionando", "Teste do EduPlay neste aparelho", VERDE_CLARO),
    "lembrete-quarta": ("lembrete-quarta.jpg", "Ritmo da semana", "Acompanhe o estudo de perto", VERDE_CLARO),
    "resumo-sexta": ("resumo-sexta.jpg", "Resumo da semana", "Veja como foi o estudo", AMARELO),
    "renovacao-pix": ("renovacao-pix.jpg", "Continue sem parar", "Renove quando puder", OURO),
    "carencia-cartao": ("carencia-cartao.jpg", "Acesso protegido", "Regularize quando puder", AZUL),
    "repeticao": ("repeticao.jpg", "Só um lembrete", "Veja quando puder", ROSA),
}


def s(v):
    return int(round(v * SS))


def _fonte(candidatos, tamanho):
    for caminho in candidatos:
        if os.path.exists(caminho):
            return ImageFont.truetype(caminho, tamanho * SS)
    raise FileNotFoundError(candidatos)


def fonte_titulo(tamanho):
    return _fonte(
        [
            "/usr/share/fonts/truetype/noto/NotoSansDisplay-Black.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ],
        tamanho,
    )


def fonte_texto(tamanho, negrito=False):
    candidatos = (
        [
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if negrito
        else [
            "/usr/share/fonts/truetype/noto/NotoSans-SemiBold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    return _fonte(candidatos, tamanho)


def fonte_que_cabe(d, texto, fabrica, tamanho, largura_max):
    """Maior tamanho <= tamanho em que o texto cabe; para se não couber."""
    while tamanho > 24:
        fonte = fabrica(tamanho)
        if d.textlength(texto, font=fonte) / SS <= largura_max:
            return fonte
        tamanho -= 2
    fonte = fabrica(tamanho)
    largura = d.textlength(texto, font=fonte) / SS
    assert largura <= largura_max, f"texto não cabe: {texto!r} ({largura:.0f}px > {largura_max}px)"
    return fonte


def fundo(img, destaque):
    grad = Image.new("RGB", (1, H * SS))
    for y in range(H * SS):
        t = y / (H * SS)
        grad.putpixel((0, y), tuple(int(VERDE_TOPO[i] + (VERDE_BASE[i] - VERDE_TOPO[i]) * t) for i in range(3)))
    img.paste(grad.resize((W * SS, H * SS)), (0, 0))

    # Brilho suave atrás da cena (lado direito), sem tocar no texto.
    brilho = Image.new("L", (W * SS, H * SS), 0)
    bd = ImageDraw.Draw(brilho)
    cx, cy, r = s(930), s(300), s(300)
    bd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=80)
    brilho = brilho.filter(ImageFilter.GaussianBlur(s(80)))
    luz = Image.new("RGB", (W * SS, H * SS), (46, 160, 120))
    img.paste(luz, (0, 0), brilho)

    d = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(7)
    for _ in range(22):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        r = rng.uniform(4, 26)
        d.ellipse([s(x - r), s(y - r), s(x + r), s(y + r)], fill=(255, 255, 255, rng.randint(5, 16)))
    # Arco de destaque no canto inferior esquerdo, fora da margem do texto.
    d.ellipse([s(-260), s(430), s(220), s(910)], outline=destaque + (70,), width=s(26))
    return d


def _bezier(p0, p1, p2, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append((
            (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t**2 * p2[0],
            (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t**2 * p2[1],
        ))
    return pts


def folha(d, base, angulo_graus, comprimento, largura, cor=FOLHA, cor_luz=FOLHA_LUZ):
    ang = math.radians(angulo_graus - 90)
    ux, uy = math.cos(ang), math.sin(ang)
    px, py = -uy, ux
    ponta = (base[0] + ux * comprimento, base[1] + uy * comprimento)
    meio = (base[0] + ux * comprimento * 0.45, base[1] + uy * comprimento * 0.45)
    lado1 = (meio[0] + px * largura, meio[1] + py * largura)
    lado2 = (meio[0] - px * largura, meio[1] - py * largura)
    contorno = _bezier(base, lado1, ponta) + _bezier(ponta, lado2, base)
    d.polygon([(s(x), s(y)) for x, y in contorno], fill=cor + (255,))
    nervura = _bezier(base, meio, ponta, 24)
    d.line([(s(x), s(y)) for x, y in nervura], fill=FOLHA_SOMBRA + (200,), width=s(4))


def planta(d, base, altura=250, folhas=5):
    bx, by = base
    topo = (bx + 18, by - altura)
    caule = _bezier(base, (bx - 14, by - altura * 0.55), topo, 48)
    for i, (x, y) in enumerate(caule):
        t = i / (len(caule) - 1)
        r = 11 * (1 - t) + 4
        d.ellipse([s(x - r), s(y - r), s(x + r), s(y + r)], fill=(46, 105, 52, 255))
    for i in range(folhas):
        t = 0.22 + 0.72 * (i / max(folhas - 1, 1))
        x, y = caule[int(t * (len(caule) - 1))]
        lado = -1 if i % 2 == 0 else 1
        comp = altura * (0.5 - 0.24 * t)
        folha(d, (x, y), lado * (52 - 14 * t), comp, comp * 0.34)
    folha(d, topo, -16, altura * 0.32, altura * 0.32 * 0.34)
    folha(d, topo, 20, altura * 0.28, altura * 0.28 * 0.34)
    return topo


def livro(d, cx, cy, largura=380):
    meia = largura / 2
    d.polygon(
        [(s(cx - meia - 12), s(cy + 20)), (s(cx), s(cy - 4)), (s(cx + meia + 12), s(cy + 20)),
         (s(cx + meia + 12), s(cy + 74)), (s(cx), s(cy + 52)), (s(cx - meia - 12), s(cy + 74))],
        fill=(13, 84, 96, 255),
    )
    for lado in (-1, 1):
        borda = cx + lado * meia
        topo = _bezier((cx, cy - 10), (cx + lado * meia * 0.55, cy - 34), (borda, cy + 6))
        pagina = topo + [(borda, cy + 60), (cx, cy + 40)]
        d.polygon([(s(x), s(y)) for x, y in pagina], fill=(255, 251, 235, 255))
        for i in range(3):
            yy = cy + 4 + i * 14
            d.line([s(cx + lado * 28), s(yy), s(cx + lado * (meia - 38 - i * 18)), s(yy + 9)],
                   fill=(180, 190, 175, 255), width=s(5))
    d.line([s(cx), s(cy - 10), s(cx), s(cy + 42)], fill=(210, 200, 170, 255), width=s(4))


def estrela(d, cx, cy, r, cor=AMARELO):
    pts = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        raio = r if i % 2 == 0 else r * 0.32
        pts.append((s(cx + raio * math.cos(ang)), s(cy + raio * math.sin(ang))))
    d.polygon(pts, fill=cor + (235,))


def selo(d, cx, cy, r, destaque, simbolo):
    """Círculo de destaque com símbolo simples desenhado em branco."""
    d.ellipse([s(cx - r + 6), s(cy - r + 10), s(cx + r + 6), s(cy + r + 10)], fill=(0, 0, 0, 70))
    d.ellipse([s(cx - r), s(cy - r), s(cx + r), s(cy + r)], fill=destaque + (255,))
    branco = BRANCO + (255,)
    if simbolo == "check":
        d.line([s(cx - 34), s(cy + 2), s(cx - 10), s(cy + 28), s(cx + 38), s(cy - 30)],
               fill=branco, width=s(15), joint="curve")
    elif simbolo == "calendario":
        d.rounded_rectangle([s(cx - 36), s(cy - 30), s(cx + 36), s(cy + 36)], radius=s(10), outline=branco, width=s(10))
        d.line([s(cx - 36), s(cy - 6), s(cx + 36), s(cy - 6)], fill=branco, width=s(8))
        d.line([s(cx - 18), s(cy - 44), s(cx - 18), s(cy - 18)], fill=branco, width=s(9))
        d.line([s(cx + 18), s(cy - 44), s(cx + 18), s(cy - 18)], fill=branco, width=s(9))
    elif simbolo == "grafico":
        for i, alt in enumerate([26, 44, 62]):
            x = cx - 42 + i * 34
            d.rounded_rectangle([s(x), s(cy + 34 - alt), s(x + 22), s(cy + 34)], radius=s(6), fill=branco)
    elif simbolo == "ciclo":
        d.arc([s(cx - 38), s(cy - 38), s(cx + 38), s(cy + 38)], start=40, end=320, fill=branco, width=s(12))
        d.polygon([(s(cx + 30), s(cy - 52)), (s(cx + 52), s(cy - 18)), (s(cx + 12), s(cy - 16))], fill=branco)
    elif simbolo == "escudo":
        d.polygon([(s(cx), s(cy - 44)), (s(cx + 38), s(cy - 28)), (s(cx + 38), s(cy + 8)),
                   (s(cx), s(cy + 46)), (s(cx - 38), s(cy + 8)), (s(cx - 38), s(cy - 28))],
                  outline=branco, width=s(10))
        d.line([s(cx - 18), s(cy + 2), s(cx - 4), s(cy + 18), s(cx + 22), s(cy - 16)],
               fill=branco, width=s(11), joint="curve")
    elif simbolo == "relogio":
        d.ellipse([s(cx - 38), s(cy - 38), s(cx + 38), s(cy + 38)], outline=branco, width=s(10))
        d.line([s(cx), s(cy), s(cx), s(cy - 24)], fill=branco, width=s(10))
        d.line([s(cx), s(cy), s(cx + 20), s(cy + 10)], fill=branco, width=s(10))


SIMBOLOS = {
    "teste": "check",
    "lembrete-quarta": "calendario",
    "resumo-sexta": "grafico",
    "renovacao-pix": "ciclo",
    "carencia-cartao": "escudo",
    "repeticao": "relogio",
}


def gerar_arte(tipo):
    arquivo, titulo, subtitulo, destaque = ARTES[tipo]
    img = Image.new("RGB", (W * SS, H * SS), VERDE_BASE)
    d = fundo(img, destaque)

    # Marca no topo, dentro da margem segura.
    folha(d, (MARGEM_X + 18, MARGEM_Y + 34), -38, 34, 12)
    folha(d, (MARGEM_X + 18, MARGEM_Y + 34), 38, 34, 12)
    d.text((s(MARGEM_X + 48), s(MARGEM_Y - 6)), "EduPlay", font=fonte_titulo(44), fill=BRANCO + (255,))

    # Texto à esquerda, medido para caber antes da cena.
    largura_texto = 620
    f_titulo = fonte_que_cabe(d, titulo, fonte_titulo, 84, largura_texto)
    # Quebra o título em duas linhas quando ele é longo, sem encolher demais.
    palavras = titulo.split()
    if len(palavras) > 2 and d.textlength(titulo, font=f_titulo) / SS > 560:
        meio = (len(palavras) + 1) // 2
        linhas = [" ".join(palavras[:meio]), " ".join(palavras[meio:])]
        f_titulo = fonte_que_cabe(d, max(linhas, key=len), fonte_titulo, 88, largura_texto)
    else:
        linhas = [titulo]
    y = 196
    for linha in linhas:
        d.text((s(MARGEM_X), s(y)), linha, font=f_titulo, fill=BRANCO + (255,))
        y += 102
    f_sub = fonte_que_cabe(d, subtitulo, lambda t: fonte_texto(t), 40, largura_texto)
    d.text((s(MARGEM_X), s(y + 14)), subtitulo, font=f_sub, fill=MENTA + (255,))
    # Linha de destaque sob o texto.
    d.rounded_rectangle([s(MARGEM_X), s(y + 86), s(MARGEM_X + 150), s(y + 98)], radius=s(6), fill=destaque + (255,))

    # Cena à direita: livro + planta + selo do tipo, tudo na margem.
    cx = 930
    d.ellipse([s(cx - 230), s(452), s(cx + 230), s(506)], fill=(0, 0, 0, 70))
    livro(d, cx, 428, largura=380)
    planta(d, (cx, 438), altura=252, folhas=5)
    selo(d, cx + 150, 196, 72, destaque, SIMBOLOS[tipo])
    estrela(d, cx - 190, 176, 24)
    estrela(d, cx - 150, 300, 16)
    estrela(d, cx + 196, 330, 18)

    destino = os.path.join(RAIZ, "public", "push", arquivo)
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    img.resize((W, H), Image.LANCZOS).save(destino, quality=90)
    print(f"[push] {destino} gerado ({W}x{H})")
    return destino


def gerar_icone_push():
    """Ícone da notificação com respiro: logo menor sobre branco,
    para o recorte arredondado do Android não encostar no desenho."""
    origem = os.path.join(RAIZ, "public", "icons", "icon-512.png")
    destino = os.path.join(RAIZ, "public", "icons", "icon-push-512.png")
    logo = Image.open(origem).convert("RGBA")
    quadro = Image.new("RGBA", (512, 512), (255, 255, 255, 255))
    lado = 400  # margem de 56px de cada lado
    quadro.alpha_composite(logo.resize((lado, lado), Image.LANCZOS), ((512 - lado) // 2, (512 - lado) // 2))
    quadro.save(destino)
    print(f"[push] {destino} gerado (512x512)")


if __name__ == "__main__":
    for tipo in ARTES:
        gerar_arte(tipo)
    gerar_icone_push()
