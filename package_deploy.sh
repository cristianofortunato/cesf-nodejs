#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUTPUT_DIR="$ROOT_DIR/dist"
ARCHIVE_NAME="cesf-nodejs-deploy-$TIMESTAMP.tar.gz"
ARCHIVE_PATH="$OUTPUT_DIR/$ARCHIVE_NAME"
INCLUDE_ENV="false"

usage() {
  cat <<'EOF'
Uso: ./package_deploy.sh [--include-env] [--output arquivo.tar.gz]

Opcoes:
  --include-env       Inclui o arquivo .env no pacote.
  --output ARQUIVO    Define o caminho do arquivo gerado.
  --help              Exibe esta ajuda.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --include-env)
      INCLUDE_ENV="true"
      shift
      ;;
    --output)
      if [[ $# -lt 2 ]]; then
        echo "Erro: informe um caminho apos --output." >&2
        exit 1
      fi
      ARCHIVE_PATH="$2"
      shift 2
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "Erro: opcao desconhecida '$1'." >&2
      usage >&2
      exit 1
      ;;
  esac
done

mkdir -p "$(dirname "$ARCHIVE_PATH")"

INCLUDE_FILES=(
  "index.js"
  "package.json"
  "package-lock.json"
  ".env.example"
  "README.md"
  "LOGGER_GUIDE.md"
)

AUTO_INCLUDE_DIRS=()
EXCLUDE_TOP_LEVEL_DIRS=(
  ".git"
  ".vscode"
  "dist"
  "logs"
  "node_modules"
  "reports"
  "storage"
)

for entry_path in "$ROOT_DIR"/*/; do
  [[ -d "$entry_path" ]] || continue

  entry_name="$(basename "$entry_path")"
  skip_dir="false"

  for excluded_name in "${EXCLUDE_TOP_LEVEL_DIRS[@]}"; do
    if [[ "$entry_name" == "$excluded_name" ]]; then
      skip_dir="true"
      break
    fi
  done

  if [[ "$skip_dir" == "false" ]]; then
    AUTO_INCLUDE_DIRS+=("$entry_name")
  fi
done

INCLUDE_PATHS=(
  "${INCLUDE_FILES[@]}"
  "${AUTO_INCLUDE_DIRS[@]}"
  "storage/private/assinaturas"
  "storage/private/uploads"
)

if [[ "$INCLUDE_ENV" == "true" && -f "$ROOT_DIR/.env" ]]; then
  INCLUDE_PATHS+=(".env")
fi

MISSING_PATHS=()
FINAL_PATHS=()
for relative_path in "${INCLUDE_PATHS[@]}"; do
  if [[ -e "$ROOT_DIR/$relative_path" ]]; then
    FINAL_PATHS+=("$relative_path")
  else
    MISSING_PATHS+=("$relative_path")
  fi
done

if [[ ${#FINAL_PATHS[@]} -eq 0 ]]; then
  echo "Erro: nenhum arquivo encontrado para compactar." >&2
  exit 1
fi

TMP_FILE_LIST="$(mktemp)"
trap 'rm -f "$TMP_FILE_LIST"' EXIT
printf '%s\n' "${FINAL_PATHS[@]}" > "$TMP_FILE_LIST"

tar --exclude='.DS_Store' -czf "$ARCHIVE_PATH" -C "$ROOT_DIR" -T "$TMP_FILE_LIST"

echo "Pacote gerado: $ARCHIVE_PATH"
echo "Itens incluidos:"
printf ' - %s\n' "${FINAL_PATHS[@]}"

if [[ ${#MISSING_PATHS[@]} -gt 0 ]]; then
  echo "Itens ignorados porque nao existem neste ambiente:"
  printf ' - %s\n' "${MISSING_PATHS[@]}"
fi

if [[ "$INCLUDE_ENV" != "true" ]]; then
  echo ".env nao foi incluido. Use --include-env se quiser empacota-lo."
fi