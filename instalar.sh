# Infinity Book: instala ou atualiza em /opt/infinity-book, com HTTPS pelo Tailscale
set -u
PASTA="${IB_PASTA:-/opt/infinity-book}"
FONTE="${IB_FONTE:-https://codeload.github.com/igotheigo/Infinity_Book/tar.gz/refs/heads/main}"
DATA=$(date +%Y%m%d-%H%M%S)
VELHO=""
diz() { echo "== $*"; }
para() { echo; echo "PAROU: $*"; exit 1; }

SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo"; fi
for c in docker curl tar tailscale; do
  command -v "$c" > /dev/null 2>&1 || para "o comando $c nao existe nesta maquina. Nada foi mudado."
done
$SUDO docker compose version > /dev/null 2>&1 < /dev/null || para "falta o docker compose. Nada foi mudado."

TMP=$(mktemp -d) || para "nao consegui criar pasta temporaria."
trap 'rm -rf "$TMP"' EXIT
diz "Baixando o Infinity Book do GitHub"
curl -fsSL --retry 2 -m 180 -o "$TMP/ib.tgz" "$FONTE" || para "nao consegui baixar. Nada foi mudado."
mkdir -p "$TMP/novo"
tar -xzf "$TMP/ib.tgz" -C "$TMP/novo" --strip-components=1 || para "o arquivo baixado veio com defeito. Nada foi mudado."
for f in Dockerfile docker-compose.yml package.json server/index.js web/index.html web/js/app.js web/js/data/map.json; do
  [ -s "$TMP/novo/$f" ] || para "faltou $f no que foi baixado. Nada foi mudado."
done

usada() { ss -ltnH 2> /dev/null | awk '{print $4}' | grep -q ":$1\$"; }
PORTA=""
if [ -f "$PASTA/.env" ]; then PORTA=$(sed -n 's/^PORTA_LOCAL=\([0-9][0-9]*\)$/\1/p' "$PASTA/.env" | head -n 1); fi
if [ -z "$PORTA" ]; then
  for p in $(seq 8095 8130); do if usada "$p"; then :; else PORTA=$p; break; fi; done
fi
[ -n "$PORTA" ] || para "nao achei porta livre entre 8095 e 8130. Nada foi mudado."

volta() {
  echo
  echo "Algo falhou. Voltando ao que estava antes."
  if [ -n "$VELHO" ]; then
    (cd "$PASTA" && $SUDO docker compose down > /dev/null 2>&1 < /dev/null)
    $SUDO rm -rf "$PASTA/server" "$PASTA/web"
    $SUDO cp -a "$VELHO/." "$PASTA/"
    (cd "$PASTA" && $SUDO docker compose up -d --build > /dev/null 2>&1 < /dev/null)
    para "deixei a versao anterior no ar. Seus dados nao foram tocados."
  fi
  (cd "$PASTA" && $SUDO docker compose down > /dev/null 2>&1 < /dev/null)
  para "o servico nao subiu. Veja a mensagem acima. A pasta $PASTA ficou para olhar."
}

if [ -f "$PASTA/docker-compose.yml" ]; then
  diz "Ja existe: guardando a versao atual e uma copia dos dados"
  VELHO="$PASTA/versoes/$DATA"
  $SUDO mkdir -p "$VELHO" || para "sem espaco ou sem permissao em $PASTA. Nada foi mudado."
  for f in Dockerfile docker-compose.yml package.json server web; do $SUDO cp -a "$PASTA/$f" "$VELHO/" || para "nao consegui guardar a versao atual. Nada foi mudado."; done
  (cd "$PASTA" && $SUDO docker compose stop < /dev/null > /dev/null 2>&1)
  if [ -d "$PASTA/data" ]; then
    $SUDO mkdir -p "$PASTA/copias"
    if $SUDO tar -czf "$PASTA/copias/data-$DATA.tgz" -C "$PASTA" data; then :; else
      $SUDO rm -f "$PASTA/copias/data-$DATA.tgz"
      (cd "$PASTA" && $SUDO docker compose start < /dev/null > /dev/null 2>&1)
      para "nao consegui copiar os dados (disco cheio?). Nada foi mudado."
    fi
  fi
  $SUDO rm -rf "$PASTA/server" "$PASTA/web"
fi

diz "Montando em $PASTA"
$SUDO mkdir -p "$PASTA/data" && $SUDO cp -a "$TMP/novo/." "$PASTA/" || volta
if [ -f "$PASTA/.env" ]; then :; else echo "PORTA_LOCAL=$PORTA" | $SUDO tee "$PASTA/.env" > /dev/null; fi
(cd "$PASTA" && $SUDO docker compose up -d --build < /dev/null) || volta

diz "Esperando o painel responder"
OK=""
for i in $(seq 1 40); do
  if curl -fsS -m 3 "http://127.0.0.1:$PORTA/api/health" 2> /dev/null | grep -q '"ok":true'; then OK=1; break; fi
  sleep 1
done
if [ -z "$OK" ]; then (cd "$PASTA" && $SUDO docker compose logs --tail 20 < /dev/null); volta; fi

diz "Ligando o HTTPS do Tailscale"
SERVE=$($SUDO tailscale serve status --json 2> /dev/null < /dev/null | tr -d ' \n')
HTTPS=""
for p in $(seq 8450 8470); do
  if echo "$SERVE" | grep -q ":$p\"[^}]*\"Proxy\":\"http://127.0.0.1:$PORTA\""; then HTTPS=$p; break; fi
done
if [ -z "$HTTPS" ]; then
  for p in $(seq 8450 8470); do
    if echo "$SERVE" | grep -q "[:\"]$p\"" || usada "$p"; then :; else HTTPS=$p; break; fi
  done
  echo "   Se aparecer um link do login.tailscale.com, abra e aprove. Eu espero ate 5 minutos."
  $SUDO timeout 300 tailscale serve --bg "--https=$HTTPS" "http://127.0.0.1:$PORTA" < /dev/null
  if [ $? -eq 0 ]; then :; else
    echo
    echo "ATENCAO: o painel esta no ar, mas o HTTPS nao ligou."
    echo "1. Abra https://login.tailscale.com/admin/dns e ligue HTTPS Certificates."
    echo "2. Cole este bloco de novo: ele continua daqui."
    exit 1
  fi
fi
NOME=$($SUDO tailscale status --json 2> /dev/null < /dev/null | grep -m 1 '"DNSName"' | sed 's/.*: *"\(.*\)\.".*/\1/')
LINK="https://$NOME:$HTTPS"
OK=""
for i in $(seq 1 20); do
  if curl -fsS -m 8 "$LINK/api/health" 2> /dev/null | grep -q '"ok":true'; then OK=1; break; fi
  sleep 2
done
(cd "$PASTA/versoes" 2> /dev/null && ls -1 | sort | head -n -3 | while read -r v; do $SUDO rm -rf "./$v"; done)
(cd "$PASTA/copias" 2> /dev/null && ls -1 | sort | head -n -3 | while read -r v; do $SUDO rm -f "./$v"; done)
echo
if [ -n "$OK" ]; then echo "PRONTO. Abra: $LINK"; else
  echo "ATENCAO: o painel esta no ar, mas ainda nao respondeu em $LINK"
  echo "O certificado pode levar alguns minutos na primeira vez. Tente abrir daqui a pouco."
fi
if curl -fsS -m 5 "http://127.0.0.1:$PORTA/api/session" 2> /dev/null | grep -q '"setup":true'; then
  echo "A primeira conta criada e a que administra. Abra agora e crie a sua."
fi
echo
echo "Para desfazer:"
echo "  $SUDO tailscale serve --https=$HTTPS off"
echo "  cd $PASTA && $SUDO docker compose down"
echo "  (os dados continuam em $PASTA/data)"
