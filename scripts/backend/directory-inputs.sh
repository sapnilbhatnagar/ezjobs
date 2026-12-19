#!/usr/bin/env bash
# Download data only. Never execute code from a registry or visit its links.
set -euo pipefail
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
download_directory() {
  curl --proto '=https' --proto-redir '=https' --max-redirs 5 --max-time 75 --retry 1 --max-filesize "$1" --fail --silent --show-error --location "$2" --output "$3"
}
download_directory 65000000 'https://codeload.github.com/kalil0321/ats-scrapers/tar.gz/083a74c910fa3fc1a28cf94702293afe56724cb3' "$root/boards.tar.gz"
download_directory 40000000 'https://huggingface.co/datasets/latmay/ats-career-page-urls/resolve/1aa3b5472b237636d125dbd8713b3a42a0cff229/ats_career_page_urls.csv' "$root/careers.csv"
download_directory 8000000 'https://huggingface.co/datasets/storesignalhq/ats-job-boards/resolve/bd1eac1b8edce114620634b75193c67729a5e93d/boards.csv' "$root/boards.csv"
python3 scripts/backend/collect-directories.py "$root/boards.tar.gz" "$root/careers.csv" "$root/boards.csv" "$1"
