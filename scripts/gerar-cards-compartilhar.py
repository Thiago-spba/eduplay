#!/usr/bin/env python3
# Gera os cards de imagem de compartilhamento do EduPlay (1080x1080,
# quadrado: aparece grande no WhatsApp e serve em status/feed; a prévia
# do link continua sendo o og-card 1200x630).
#
# Fio visual (ideia do Thiago): o logotipo é uma planta em crescimento —
# a criança adquirindo conhecimento e desenvolvendo a capacidade de
# interagir com o mundo real. Cada card mostra a planta num momento
# desse crescimento, condizente com a mensagem de cada público:
#   pai -> pai        : planta crescendo + resumo do que ele aprendeu
#   criança -> pais   : planta florescendo, conquista e orgulho
#   criança -> colega : plantas disputando crescer, XP e desafio
#
# Uso: python3 scripts/gerar-cards-compartilhar.py
# Requer Pillow e as fontes Noto Sans / Noto Sans Display (ou DejaVu
# como reserva). Saída em public/cards/*.jpg — binários não sobem pela
# ferramenta GitHub; precisam ir junto na publicação, igual ao og-card.
#
# Texto honesto: nada de "resultado garantido"; teste é de 5 dias
# ÚTEIS grátis, sem cartão; depois a partir de R$ 20/mês.

import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SS = 2  # supersampling: desenha em 2160 e reduz para 1080 (bordas limpas)
W = H = 1080

# Margem segura: nenhum texto encosta na borda. O ambiente de
# publicação pode não ter a fonte Noto e cair para DejaVu, que é mais
# larga — sem medir, o título do pai-celular media 1109px numa
# imagem de 1080 e cortava letra dos dois lados no WhatsApp
# (relato do Thiago, 2026-12-28). Por isso todo texto principal é
# medido com a fonte real e a fonte encolhe até caber aqui dentro.
MARGEM_SEGURA = 72
LARGURA_UTIL = W - 2 * MARGEM_SEGURA

# Identidade (mesma do og-card-v3 e do site)
VERDE_FUNDO_TOPO = (4, 51, 38)
VERDE_FUNDO_BASE = (10, 92, 64)
VERDE_CLARO = (110, 231, 183)
MENTA = (216, 243, 230)
BRANCO = (255, 255, 255)
LARANJA = (249, 115, 22)
AMARELO = (253, 224, 130)
OURO = (245, 197, 66)
FOLHA_LUZ = (129, 199, 132)
FOLHA = (76, 175, 80)
FOLHA_SOMBRA = (46, 125, 50)
CAULE = (62, 39, 35)
TERRA = (92, 44, 22)
VASO = (168, 87, 50)
AZUL = (59, 130, 246)


def _fonte(candidatos, tamanho):
    for caminho in candidatos:
        if os.path.exists(caminho):
            return ImageFont.truetype(caminho, tamanho * SS)
    raise FileNotFoundError(candidatos)


def fonte_titulo(tamanho):
    return _fonte(
        [
            "/usr/share/fonts/truetype/noto/NotoSansDisplay-Black.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ],
        tamanho,
    )


def fonte_texto(tamanho, negrito=False):
    if negrito:
        return _fonte(
            [
                "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            ],
            tamanho,
        )
    return _fonte(
        [
            "/usr/share/fonts/truetype/noto/NotoSans-SemiBold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        tamanho,
    )


def s(v):
    return v * SS


# ---------------------------------------------------------------- fundo
def fundo(img, brilho_xy=(540, 620), brilho_r=430):
    """Gradiente verde + brilho radial atrás da planta + bolhas de luz."""
    topo, base = VERDE_FUNDO_TOPO, VERDE_FUNDO_BASE
    grad = Image.new("RGB", (1, H * SS))
    for y in range(H * SS):
        t = y / (H * SS)
        grad.putpixel(
            (0, y),
            tuple(int(topo[i] + (base[i] - topo[i]) * t) for i in range(3)),
        )
    img.paste(grad.resize((W * SS, H * SS)), (0, 0))

    brilho = Image.new("L", (W * SS, H * SS), 0)
    bd = ImageDraw.Draw(brilho)
    cx, cy, r = s(brilho_xy[0]), s(brilho_xy[1]), s(brilho_r)
    bd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=90)
    brilho = brilho.filter(ImageFilter.GaussianBlur(s(90)))
    luz = Image.new("RGB", (W * SS, H * SS), (64, 190, 150))
    img.paste(luz, (0, 0), brilho)

    d = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(42)
    for _ in range(26):  # bolhas de luz suaves
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        r = rng.uniform(6, 42)
        d.ellipse(
            [s(x - r), s(y - r), s(x + r), s(y + r)],
            fill=(255, 255, 255, rng.randint(6, 20)),
        )
    return d


def estrela(d, cx, cy, r, cor=AMARELO, alfa=255):
    """Estrela de 4 pontas (brilho)."""
    pts = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        raio = r if i % 2 == 0 else r * 0.32
        pts.append((s(cx + raio * math.cos(ang)), s(cy + raio * math.sin(ang))))
    d.polygon(pts, fill=cor + (alfa,))


def estrela5(d, cx, cy, r, cor=OURO, alfa=255):
    pts = []
    for i in range(10):
        ang = math.pi / 5 * i - math.pi / 2
        raio = r if i % 2 == 0 else r * 0.45
        pts.append((s(cx + raio * math.cos(ang)), s(cy + raio * math.sin(ang))))
    d.polygon(pts, fill=cor + (alfa,))


def brilhos(d, pontos):
    for x, y, r in pontos:
        estrela(d, x, y, r, alfa=235)


# ---------------------------------------------------------------- planta
def _bezier(p0, p1, p2, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t**2 * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t**2 * p2[1]
        pts.append((x, y))
    return pts


def folha(d, base, angulo_graus, comprimento, largura, cor=FOLHA, cor_luz=FOLHA_LUZ):
    """Folha apontando na direção do ângulo (0 = para cima, + = direita)."""
    ang = math.radians(angulo_graus - 90)
    ux, uy = math.cos(ang), math.sin(ang)  # direção da folha
    px, py = -uy, ux  # perpendicular
    bx, by = base
    ponta = (bx + ux * comprimento, by + uy * comprimento)
    meio = (bx + ux * comprimento * 0.45, by + uy * comprimento * 0.45)
    lado1 = (meio[0] + px * largura, meio[1] + py * largura)
    lado2 = (meio[0] - px * largura, meio[1] - py * largura)
    contorno = _bezier(base, lado1, ponta) + _bezier(ponta, lado2, base)
    d.polygon([(s(x), s(y)) for x, y in contorno], fill=cor + (255,))
    # metade iluminada: folha menor deslocada para o lado da luz
    desloc = (px * largura * 0.18, py * largura * 0.18)
    b2 = (bx + desloc[0], by + desloc[1])
    p2 = (ponta[0] + desloc[0] * 0.4, ponta[1] + desloc[1] * 0.4)
    m2 = (meio[0] + desloc[0], meio[1] + desloc[1])
    l2 = (m2[0] + px * largura * 0.55, m2[1] + py * largura * 0.55)
    interno = _bezier(b2, l2, p2) + _bezier(p2, m2, b2)
    d.polygon([(s(x), s(y)) for x, y in interno], fill=cor_luz + (170,))
    # nervura
    nervura = _bezier(base, meio, ponta, 24)
    d.line(
        [(s(x), s(y)) for x, y in nervura],
        fill=FOLHA_SOMBRA + (200,),
        width=s(4),
    )


def flor(d, cx, cy, r=54, petala=(249, 168, 212), miolo=OURO):
    for i in range(6):
        ang = math.radians(60 * i - 90)
        px, py = cx + math.cos(ang) * r * 0.72, cy + math.sin(ang) * r * 0.72
        d.ellipse(
            [s(px - r * 0.52), s(py - r * 0.52), s(px + r * 0.52), s(py + r * 0.52)],
            fill=petala + (255,),
        )
    d.ellipse([s(cx - r * 0.42), s(cy - r * 0.42), s(cx + r * 0.42), s(cy + r * 0.42)], fill=miolo + (255,))
    d.ellipse([s(cx - r * 0.2), s(cy - r * 0.2), s(cx + r * 0.2), s(cy + r * 0.2)], fill=(217, 119, 6, 255))


def planta(d, base, altura=340, folhas=5, com_flor=False, inclinacao=26):
    """Planta crescendo: caule curvo, folhas alternadas, flor opcional."""
    bx, by = base
    topo = (bx + inclinacao, by - altura)
    controle = (bx - inclinacao * 0.6, by - altura * 0.55)
    caule = _bezier(base, controle, topo, 48)
    for i, (x, y) in enumerate(caule):
        t = i / (len(caule) - 1)
        r = 13 * (1 - t) + 5
        d.ellipse([s(x - r), s(y - r), s(x + r), s(y + r)], fill=(46, 105, 52, 255))
    # folhas ao longo do caule, maiores embaixo
    for i in range(folhas):
        t = 0.22 + 0.72 * (i / max(folhas - 1, 1))
        idx = int(t * (len(caule) - 1))
        x, y = caule[idx]
        lado = -1 if i % 2 == 0 else 1
        comp = altura * (0.52 - 0.26 * t)
        folha(d, (x, y), lado * (52 - 14 * t), comp, comp * 0.34)
    folha(d, topo, -16, altura * 0.34, altura * 0.34 * 0.34)
    folha(d, topo, 20, altura * 0.3, altura * 0.3 * 0.34)
    if com_flor:
        flor(d, topo[0] + 6, topo[1] - altura * 0.16, r=altura * 0.17)
    return topo


def broto(d, base, altura=120):
    bx, by = base
    topo = (bx, by - altura)
    d.line([s(bx), s(by), s(topo[0]), s(topo[1])], fill=(46, 105, 52, 255), width=s(10))
    folha(d, topo, -42, altura * 0.95, altura * 0.34)
    folha(d, topo, 42, altura * 0.95, altura * 0.34)


def livro(d, cx, cy, largura=560):
    """Livro aberto: a planta nasce do conhecimento."""
    meia = largura / 2
    # capa
    d.polygon(
        [
            (s(cx - meia - 16), s(cy + 26)),
            (s(cx), s(cy - 6)),
            (s(cx + meia + 16), s(cy + 26)),
            (s(cx + meia + 16), s(cy + 96)),
            (s(cx), s(cy + 66)),
            (s(cx - meia - 16), s(cy + 96)),
        ],
        fill=(13, 84, 96, 255),
    )
    for lado in (-1, 1):
        borda = cx + lado * meia
        topo_pag = _bezier((cx, cy - 14), (cx + lado * meia * 0.55, cy - 44), (borda, cy + 8))
        pagina = topo_pag + [(borda, cy + 78), (cx, cy + 50)]
        d.polygon([(s(x), s(y)) for x, y in pagina], fill=(255, 251, 235, 255))
        for i in range(4):  # linhas do texto
            yy = cy + 6 + i * 17
            x1 = cx + lado * 34
            x2 = cx + lado * (meia - 44 - i * 22)
            d.line([s(x1), s(yy + abs(lado) * 0), s(x2), s(yy + 12)], fill=(180, 190, 175, 255), width=s(6))
    d.line([s(cx), s(cy - 14), s(cx), s(cy + 52)], fill=(210, 200, 170, 255), width=s(5))


def vaso(d, cx, cy, largura=210):
    meia = largura / 2
    d.polygon(
        [
            (s(cx - meia), s(cy)),
            (s(cx + meia), s(cy)),
            (s(cx + meia * 0.72), s(cy + 112)),
            (s(cx - meia * 0.72), s(cy + 112)),
        ],
        fill=VASO + (255,),
    )
    d.rounded_rectangle(
        [s(cx - meia - 14), s(cy - 34), s(cx + meia + 14), s(cy + 8)],
        radius=s(16),
        fill=(196, 110, 66, 255),
    )
    d.ellipse([s(cx - meia), s(cy - 40), s(cx + meia), s(cy - 16)], fill=TERRA + (255,))


def sombra_chao(d, cx, cy, rx=280):
    d.ellipse([s(cx - rx), s(cy - 26), s(cx + rx), s(cy + 26)], fill=(0, 0, 0, 70))


# ---------------------------------------------------------------- texto
def texto_central(d, cx, y, texto, fonte, cor):
    larg = d.textlength(texto, font=fonte)
    d.text((s(cx) - larg / 2, s(y)), texto, font=fonte, fill=cor + (255,))
    return larg / SS


def fonte_que_cabe(d, textos, fabrica, tamanho, largura_max=LARGURA_UTIL):
    """Maior tamanho <= tamanho em que todos os textos cabem.

    Mede com a fonte real do ambiente (Noto ou DejaVu), então o
    resultado cabe nos dois. Nunca devolve fonte que estoure a
    margem segura.
    """
    while tamanho > 20:
        fonte = fabrica(tamanho)
        if all(d.textlength(t, font=fonte) / SS <= largura_max for t in textos):
            return fonte, tamanho
        tamanho -= 2
    fonte = fabrica(tamanho)
    # Trava: se nem no menor tamanho couber, para a geração em vez
    # de publicar imagem com letra cortada.
    for t in textos:
        largura = d.textlength(t, font=fonte) / SS
        assert largura <= largura_max, (
            f"texto não cabe na margem segura: {t!r} mede {largura:.0f}px "
            f"para {largura_max}px — encurte a frase"
        )
    return fonte, tamanho


def cabecalho(d):
    # marca: broto + EduPlay, dentro da margem segura
    broto(d, (104, 108), altura=44)
    d.text((s(140), s(58)), "EduPlay", font=fonte_titulo(46), fill=BRANCO + (255,))
    # selo da série
    f = fonte_texto(30, negrito=True)
    t = "6º ao 9º ano"
    larg = d.textlength(t, font=f) / SS
    x1 = W - MARGEM_SEGURA - larg - 44
    d.rounded_rectangle([s(x1), s(56), s(W - MARGEM_SEGURA), s(116)], radius=s(30), fill=(255, 255, 255, 36))
    d.text((s(x1 + 22), s(68)), t, font=f, fill=MENTA + (255,))


def titulo(d, linhas, y=150, tamanho=80):
    """linhas: lista de listas de (trecho, cor).

    A fonte encolhe até a linha mais larga caber na margem segura,
    com a fonte real do ambiente — nunca corta letra na borda.
    """
    textos = ["".join(t for t, _ in linha) for linha in linhas]
    f, tamanho = fonte_que_cabe(d, textos, fonte_titulo, tamanho)
    for linha in linhas:
        total = sum(d.textlength(t, font=f) for t, _ in linha) / SS
        x = (W - total) / 2
        for trecho, cor in linha:
            d.text((s(x), s(y)), trecho, font=f, fill=cor + (255,))
            x += d.textlength(trecho, font=f) / SS
        y += tamanho * 1.16
    return y


def subtitulo(d, texto, y):
    f, _ = fonte_que_cabe(d, [texto], lambda t: fonte_texto(t), 37)
    texto_central(d, W / 2, y, texto, f, MENTA)
    return y + 52


def rodape(d, cta, linha_preco):
    # botão inteiro dentro da margem segura, texto idem
    f, _ = fonte_que_cabe(d, [cta], fonte_titulo, 42, LARGURA_UTIL - 104)
    larg = d.textlength(cta, font=f) / SS
    x1 = (W - larg) / 2 - 52
    x2 = (W + larg) / 2 + 52
    d.rounded_rectangle([s(x1), s(876), s(x2), s(964)], radius=s(44), fill=LARANJA + (255,))
    texto_central(d, W / 2, 894, cta, f, BRANCO)
    fp, _ = fonte_que_cabe(d, [linha_preco], lambda t: fonte_texto(t, negrito=True), 33)
    texto_central(d, W / 2, 986, linha_preco, fp, MENTA)


CTA_PAI = "5 dias úteis grátis · sem cartão"
PRECO_PAI = "depois, a partir de R$ 20/mês · eduplay.olloapp.com.br"
CTA_CRIANCA = "5 dias úteis grátis para testar"
PRECO_CRIANCA = "depois, a partir de R$ 20/mês · eduplay.olloapp.com.br"
CTA_COLEGA = "Mini-missão grátis · sem cadastro"
PRECO_COLEGA = "eduplay.olloapp.com.br/demo"


# ---------------------------------------------------------------- cenas
def cena_pai_resumo(d):
    sombra_chao(d, 660, 842, 300)
    livro(d, 680, 750, 480)
    planta(d, (680, 764), altura=272, folhas=5)
    brilhos(d, [(880, 470, 30), (940, 620, 20), (520, 440, 18)])
    # cartão do resumo flutuando à esquerda
    x1, y1, x2, y2 = 84, 436, 464, 842
    d.rounded_rectangle([s(x1 + 10), s(y1 + 14), s(x2 + 10), s(y2 + 14)], radius=s(30), fill=(0, 0, 0, 60))
    d.rounded_rectangle([s(x1), s(y1), s(x2), s(y2)], radius=s(30), fill=BRANCO + (255,))
    d.text((s(x1 + 34), s(y1 + 28)), "Resumo de hoje", font=fonte_texto(36, negrito=True), fill=(26, 43, 60, 255))
    itens = [("Matemática", "Frações"), ("Português", "Classes de palavras"), ("História", "Brasil Colônia")]
    yy = y1 + 96
    for materia, tema in itens:
        d.ellipse([s(x1 + 34), s(yy), s(x1 + 78), s(yy + 44)], fill=(0, 200, 150, 255))
        d.line(
            [s(x1 + 46), s(yy + 23), s(x1 + 54), s(yy + 32), s(x1 + 68), s(yy + 13)],
            fill=BRANCO + (255,),
            width=s(7),
        )
        d.text((s(x1 + 96), s(yy - 4)), materia, font=fonte_texto(33, negrito=True), fill=(26, 43, 60, 255))
        d.text((s(x1 + 96), s(yy + 34)), tema, font=fonte_texto(27), fill=(90, 110, 125, 255))
        yy += 78
    # barrinhas de evolução
    for i, alt in enumerate([24, 38, 32, 50]):
        bx = x1 + 44 + i * 66
        d.rounded_rectangle([s(bx), s(y2 - 34 - alt), s(bx + 40), s(y2 - 34)], radius=s(8), fill=AZUL + (255,))


def cena_pai_celular(d):
    sombra_chao(d, 540, 850, 300)
    # celular
    x1, y1, x2, y2 = 370, 408, 710, 856
    d.rounded_rectangle([s(x1), s(y1), s(x2), s(y2)], radius=s(52), fill=(18, 32, 44, 255))
    d.rounded_rectangle([s(x1 + 18), s(y1 + 18), s(x2 - 18), s(y2 - 18)], radius=s(40), fill=(232, 248, 240, 255))
    d.rounded_rectangle([s(492), s(y1 + 34), s(588), s(y1 + 58)], radius=s(12), fill=(18, 32, 44, 255))
    # planta saindo da tela
    planta(d, (540, 688), altura=228, folhas=4, com_flor=True)
    livro(d, 540, 682, 300)
    # chips de missão na tela
    for i, (rotulo, cor) in enumerate([("Matemática", (0, 200, 150)), ("Português", (59, 130, 246)), ("Ciências · hoje", (245, 158, 11))]):
        cy = 712 + i * 44
        f = fonte_texto(27, negrito=True)
        larg = d.textlength(rotulo, font=f) / SS
        d.rounded_rectangle(
            [s(540 - larg / 2 - 24), s(cy), s(540 + larg / 2 + 24), s(cy + 38)],
            radius=s(19),
            fill=cor + (255,),
        )
        texto_central(d, 540, cy + 3, rotulo, f, BRANCO)
    brilhos(d, [(300, 470, 28), (790, 440, 34), (830, 640, 20), (262, 660, 18)])



def cena_pai_explicacao(d):
    """Prova do metodo: ler -> responder -> explicar (planta florescendo)."""
    sombra_chao(d, 540, 852, 360)
    livro(d, 540, 660, 460)
    planta(d, (540, 674), altura=208, folhas=5, com_flor=True)
    brilhos(d, [(250, 470, 28), (838, 452, 32), (896, 620, 20), (176, 636, 18)])
    # tres passos do metodo, em cartoes
    passos = [("1", "Ler", (0, 200, 150)), ("2", "Responder", AZUL), ("3", "Explicar", LARANJA)]
    for i, (numero, rotulo, cor) in enumerate(passos):
        x1 = 84 + i * 320
        x2 = x1 + 272
        d.rounded_rectangle([s(x1 + 8), s(744), s(x2 + 8), s(856)], radius=s(28), fill=(0, 0, 0, 60))
        d.rounded_rectangle([s(x1), s(736), s(x2), s(848)], radius=s(28), fill=BRANCO + (255,))
        d.ellipse([s(x1 + 26), s(764), s(x1 + 82), s(820)], fill=cor + (255,))
        texto_central(d, x1 + 54, 772, numero, fonte_titulo(38), BRANCO)
        d.text((s(x1 + 98), s(772)), rotulo, font=fonte_texto(33, negrito=True), fill=(26, 43, 60, 255))
        if i < 2:  # setinha entre os passos
            ax = x2 + 12
            d.polygon([(s(ax), s(778)), (s(ax + 24), s(792)), (s(ax), s(806))], fill=AMARELO + (255,))


def cena_pai_ja_estudou(d):
    """Dor do pai: o resumo da semana responde, sem precisar cobrar."""
    sombra_chao(d, 812, 852, 240)
    planta(d, (812, 742), altura=250, folhas=5, com_flor=True)
    vaso(d, 812, 742, 210)
    brilhos(d, [(690, 470, 24), (948, 560, 28)])
    # calendario/resumo da semana
    x1, y1, x2, y2 = 84, 448, 620, 848
    d.rounded_rectangle([s(x1 + 10), s(y1 + 14), s(x2 + 10), s(y2 + 14)], radius=s(30), fill=(0, 0, 0, 60))
    d.rounded_rectangle([s(x1), s(y1), s(x2), s(y2)], radius=s(30), fill=BRANCO + (255,))
    d.rounded_rectangle([s(x1), s(y1), s(x2), s(y1 + 92)], radius=s(30), fill=LARANJA + (255,))
    d.rectangle([s(x1), s(y1 + 62), s(x2), s(y1 + 92)], fill=LARANJA + (255,))
    d.text((s(x1 + 36), s(y1 + 24)), "Resumo da semana", font=fonte_texto(37, negrito=True), fill=BRANCO + (255,))
    dias = ["seg", "ter", "qua", "qui", "sex"]
    yy = y1 + 120
    for i, dia in enumerate(dias):
        sexta = dia == "sex"
        if sexta:
            d.rounded_rectangle([s(x1 + 22), s(yy - 8), s(x2 - 22), s(yy + 48)], radius=s(20), fill=(220, 248, 235, 255))
        cor_pilula = LARANJA if sexta else (0, 200, 150)
        d.rounded_rectangle([s(x1 + 36), s(yy), s(x1 + 128), s(yy + 40)], radius=s(20), fill=cor_pilula + (255,))
        texto_central(d, x1 + 82, yy + 4, dia, fonte_texto(27, negrito=True), BRANCO)
        # linha do resumo daquele dia (generica, sem nota inventada)
        fim = x2 - 120 if sexta else x2 - 70 - (i % 3) * 46
        d.rounded_rectangle(
            [s(x1 + 156), s(yy + 13), s(fim), s(yy + 27)],
            radius=s(7),
            fill=((46, 160, 100) if sexta else (198, 214, 205)) + (255,),
        )
        if sexta:
            estrela5(d, x2 - 62, yy + 20, 24)
        yy += 54


def cena_crianca_conquista(d):
    sombra_chao(d, 540, 846, 320)
    livro(d, 540, 748, 540)
    planta(d, (540, 762), altura=268, folhas=5, com_flor=True)
    # medalha pendurada
    mx, my = 742, 560
    d.polygon([(s(mx - 34), s(my - 118)), (s(mx - 4), s(my - 118)), (s(mx + 10), s(my - 30)), (s(mx - 26), s(my - 30))], fill=AZUL + (255,))
    d.polygon([(s(mx + 4), s(my - 118)), (s(mx + 34), s(my - 118)), (s(mx + 26), s(my - 30)), (s(mx - 10), s(my - 30))], fill=(37, 99, 235, 255))
    d.ellipse([s(mx - 62), s(my - 62), s(mx + 62), s(my + 62)], fill=OURO + (255,))
    d.ellipse([s(mx - 48), s(my - 48), s(mx + 48), s(my + 48)], fill=(252, 211, 77, 255))
    estrela5(d, mx, my, 34, cor=(217, 119, 6))
    # confetes
    rng = random.Random(7)
    cores = [LARANJA, AMARELO, VERDE_CLARO, (249, 168, 212), AZUL]
    for _ in range(46):
        x, y = rng.uniform(90, 990), rng.uniform(400, 800)
        if 430 < x < 660 and 430 < y < 780:
            continue
        r = rng.uniform(5, 11)
        d.ellipse([s(x - r), s(y - r), s(x + r), s(y + r)], fill=rng.choice(cores) + (230,))
    brilhos(d, [(300, 470, 30), (850, 430, 24), (210, 640, 20)])


def cena_crianca_crescendo(d):
    sombra_chao(d, 540, 862, 420)
    # caminho tracejado do crescimento
    for i in range(16):
        t = i / 15
        x = 190 + t * 700
        y = 726 - math.sin(t * math.pi) * 54
        d.ellipse([s(x - 7), s(y - 7), s(x + 7), s(y + 7)], fill=VERDE_CLARO + (160,))
    broto(d, (230, 742), altura=120)
    vaso(d, 230, 742, 150)
    planta(d, (540, 752), altura=218, folhas=4)
    vaso(d, 540, 752, 190)
    planta(d, (852, 758), altura=264, folhas=5, com_flor=True)
    vaso(d, 852, 758, 220)
    # sol
    d.ellipse([s(96), s(420), s(176), s(500)], fill=OURO + (255,))
    d.ellipse([s(110), s(434), s(162), s(486)], fill=(252, 211, 77, 255))
    brilhos(d, [(170, 500, 24), (470, 440, 20), (700, 500, 26)])


def cena_colega_desafio(d):
    sombra_chao(d, 540, 864, 430)
    # planta menor (você?) e planta maior com bandeira
    broto(d, (300, 752), altura=160)
    vaso(d, 300, 752, 170)
    planta(d, (770, 758), altura=294, folhas=5, com_flor=True)
    vaso(d, 770, 758, 230)
    # bandeira fincada ao lado da planta maior
    d.line([s(928), s(758), s(928), s(596)], fill=BRANCO + (255,), width=s(8))
    d.polygon([(s(928), s(596)), (s(1010), s(622)), (s(928), s(650))], fill=LARANJA + (255,))
    # selo VS
    d.ellipse([s(462), s(560), s(618), s(716)], fill=LARANJA + (255,))
    d.ellipse([s(478), s(576), s(602), s(700)], fill=(234, 88, 12, 255))
    texto_central(d, 540, 596, "VS", fonte_titulo(72), BRANCO)
    brilhos(d, [(180, 470, 26), (920, 520, 22), (540, 440, 20)])


def cena_colega_xp(d):
    sombra_chao(d, 500, 848, 320)
    livro(d, 500, 722, 520)
    planta(d, (500, 736), altura=262, folhas=5, com_flor=True)
    # seta de subida de nível
    seta = [(700, 720), (770, 640), (742, 640), (820, 540), (856, 600), (830, 592), (764, 700)]
    d.polygon([(s(x), s(y)) for x, y in seta], fill=OURO + (255,))
    # selos +XP
    for (cx, cy, rotulo) in [(262, 500, "+XP"), (838, 716, "medalhas")]:
        f = fonte_titulo(38)
        larg = d.textlength(rotulo, font=f) / SS
        d.rounded_rectangle(
            [s(cx - larg / 2 - 30), s(cy - 40), s(cx + larg / 2 + 30), s(cy + 40)],
            radius=s(40),
            fill=(255, 255, 255, 255),
        )
        texto_central(d, cx, cy - 26, rotulo, f, (234, 88, 12))
    # selo de estrela desenhado (sem glifo de fonte)
    d.ellipse([s(208), s(626), s(292), s(710)], fill=BRANCO + (255,))
    estrela5(d, 250, 668, 28, cor=(234, 88, 12))
    # barra de nível abaixo do livro
    d.rounded_rectangle([s(300), s(812), s(780), s(846)], radius=s(17), fill=(255, 255, 255, 70))
    d.rounded_rectangle([s(300), s(812), s(660), s(846)], radius=s(17), fill=VERDE_CLARO + (255,))
    estrela5(d, 706, 829, 28)
    brilhos(d, [(880, 450, 30), (180, 560, 20), (700, 430, 22)])


# ---------------------------------------------------------------- cards
CARDS = [
    {
        "arquivo": "pai-resumo.jpg",
        "publico": "pai -> pai",
        "titulo": [[("Você sabe o que ele", BRANCO)], [("aprendeu ", BRANCO), ("hoje?", VERDE_CLARO)]],
        "sub": "Resumo do dia e da semana, sem ficar cobrando.",
        "cena": cena_pai_resumo,
        "cta": CTA_PAI,
        "preco": PRECO_PAI,
    },
    {
        "arquivo": "pai-celular.jpg",
        "publico": "pai -> pai",
        "titulo": [[("O celular dele,", BRANCO)], [("aprendendo ", VERDE_CLARO), ("de verdade.", BRANCO)]],
        "sub": "Missões diárias do 6º ao 9º ano, no conteúdo da série.",
        "cena": cena_pai_celular,
        "cta": CTA_PAI,
        "preco": PRECO_PAI,
    },
    {
        "arquivo": "pai-explicacao.jpg",
        "publico": "pai -> pai",
        "titulo": [[("Não é só responder.", BRANCO)], [("É ", BRANCO), ("explicar.", VERDE_CLARO)]],
        "sub": "Lê, responde e explica com as próprias palavras.",
        "cena": cena_pai_explicacao,
        "cta": CTA_PAI,
        "preco": PRECO_PAI,
        "tamanho_titulo": 76,
    },
    {
        "arquivo": "pai-ja-estudou.jpg",
        "publico": "pai -> pai",
        "titulo": [[("“Já estudou?”", BRANCO)], [("O resumo ", VERDE_CLARO), ("responde.", BRANCO)]],
        "sub": "Resumo do dia e de sexta para você acompanhar.",
        "cena": cena_pai_ja_estudou,
        "cta": CTA_PAI,
        "preco": PRECO_PAI,
        "tamanho_titulo": 76,
    },
    {
        "arquivo": "crianca-conquista.jpg",
        "publico": "criança -> pais",
        "titulo": [[("Olha o que eu", BRANCO)], [("aprendi ", AMARELO), ("hoje!", BRANCO)]],
        "sub": "Missões, XP e medalhas — e você acompanha tudo.",
        "cena": cena_crianca_conquista,
        "cta": CTA_CRIANCA,
        "preco": PRECO_CRIANCA,
    },
    {
        "arquivo": "crianca-crescendo.jpg",
        "publico": "criança -> pais",
        "titulo": [[("Cada missão,", BRANCO)], [("eu cresço ", VERDE_CLARO), ("um pouco mais.", BRANCO)]],
        "sub": "Conhecimento que floresce, um dia de aula por vez.",
        "cena": cena_crianca_crescendo,
        "cta": CTA_CRIANCA,
        "preco": PRECO_CRIANCA,
        "tamanho_titulo": 72,
    },
    {
        "arquivo": "colega-desafio.jpg",
        "publico": "criança -> colega",
        "titulo": [[("Desafio: quem tira", BRANCO)], [("mais ", AMARELO), ("na mini-missão?", BRANCO)]],
        "sub": "Quero ver você me passar!",
        "cena": cena_colega_desafio,
        "cta": CTA_COLEGA,
        "preco": PRECO_COLEGA,
        "tamanho_titulo": 72,
    },
    {
        "arquivo": "colega-xp.jpg",
        "publico": "criança -> colega",
        "titulo": [[("Bora juntar ", BRANCO), ("XP?", AMARELO)], [("E você, ", VERDE_CLARO), ("já começou?", BRANCO)]],
        "sub": "Missões, XP e medalhas fazem a planta florescer.",
        "cena": cena_colega_xp,
        "cta": CTA_COLEGA,
        "preco": PRECO_COLEGA,
    },
]


def gerar(card, pasta):
    img = Image.new("RGB", (W * SS, H * SS), VERDE_FUNDO_TOPO)
    d = fundo(img)
    cabecalho(d)
    y = titulo(d, card["titulo"], y=148, tamanho=card.get("tamanho_titulo", 80))
    subtitulo(d, card["sub"], y + 6)
    card["cena"](d)
    rodape(d, card["cta"], card["preco"])
    img = img.resize((W, H), Image.LANCZOS)
    caminho = os.path.join(pasta, card["arquivo"])
    img.save(caminho, quality=90)
    return caminho


def main():
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pasta = os.path.join(raiz, "public", "cards")
    os.makedirs(pasta, exist_ok=True)
    for card in CARDS:
        caminho = gerar(card, pasta)
        print(f"{os.path.relpath(caminho, raiz)}  ({card['publico']})")


if __name__ == "__main__":
    main()
