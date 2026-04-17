import re

with open("index.html", "r", encoding="utf-8") as f:
    content = f.read()

START = content.find('<div class="pes-vehicle-image-wrapper">\n              <svg class="pes-vehicle-diagram" viewBox="0 0 320 150" aria-label="Cavalo trator mais semirreboque 5 eixos">')
END   = content.find('        </div>\n      </div>\n\n      <div id="pes_infracao_box"')

print(f"START={START} END={END}")
if START == -1 or END == -1:
    print("ERRO: marcadores nao encontrados")
    exit(1)

# Recuar START para pegar o <div class="pes-vehicle-image-wrapper"> anterior
pre = content.rfind("            <div", 0, START)
print(f"PRE={pre}")
print("OK - indices encontrados")
