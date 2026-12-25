#!/usr/bin/env bash
# Creates the folder, the pages and the `temp` folder of a new exam note in app/data.
# Keep the behavior in sync with new-exam-note.ps1.
set -euo pipefail
shopt -s nullglob

data_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../app/data" && pwd)"

fail() { printf '%s\n' "$1" >&2; }

# Reads a trimmed line into `reply`. The script ends when the input does.
ask() {
  printf '%s: ' "$1"
  IFS= read -r reply || { fail 'Cancelled.'; exit 1; }
  reply="${reply%$'\r'}"
  reply="${reply#"${reply%%[![:space:]]*}"}"
  reply="${reply%"${reply##*[![:space:]]}"}"
}

# ask_field <label> <check function> <default>: repeats until the value is valid.
ask_field() {
  local label="$1" check="$2" default="$3"
  [ -z "$default" ] || label="$label [$default]"
  while true; do
    ask "$label"
    reply="${reply:-$default}"
    if "$check"; then return; fi
  done
}

# The checks read `reply`, and explain what is wrong with it.
any_value() { true; }
is_required() { [ -n "$reply" ] || { fail 'A value is required.'; return 1; }; }

is_title() {
  is_required || return 1
  case "$reply" in *['#[]<']*) fail 'The title must not contain #, [, ] or <.'; return 1 ;; esac
  local title pattern
  for title in "$reply" "$reply – Prüfung" "$reply – Exam"; do
    # Not grep -F: Git Bash's grep crashes when -F and -i are combined.
    pattern="$(printf '%s' "$title" | sed 's/[.*^$\\]/\\&/g')"
    if grep -rqi --include='*.mdp' -e "^[[:space:]]*title:[[:space:]]*$pattern[[:space:]]*$" "$data_dir"; then
      fail "The title \"$title\" is already in use."
      return 1
    fi
  done
}

is_language() {
  [[ -z "$reply" || "$reply" =~ ^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$ ]] ||
    { fail 'Enter a language code, such as de.'; return 1; }
}

is_date() {
  [ -n "$reply" ] || return 0
  if [[ "$reply" =~ ^([0-9]{4})-([0-9]{2})-([0-9]{2})$ ]]; then
    local year=$((10#${BASH_REMATCH[1]})) month=$((10#${BASH_REMATCH[2]})) day=$((10#${BASH_REMATCH[3]})) days=31
    case "$month" in
      4|6|9|11) days=30 ;;
      2) days=28; if (( (year % 4 == 0 && year % 100 != 0) || year % 400 == 0 )); then days=29; fi ;;
    esac
    if (( year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= days )); then return 0; fi
  fi
  fail 'Enter an existing date as YYYY-MM-DD.'
  return 1
}

is_difficulty() {
  [[ -z "$reply" || "$reply" =~ ^[1-5]$ ]] || { fail 'Enter a whole number from 1 to 5.'; return 1; }
}

is_folder_name() {
  is_required || return 1
  [ "$reply" != . ] || return 0
  case "$reply" in
    *[\<\>:\"/\\\|?*]*|*.) fail 'The name must not contain < > : " / \ | ? * or end with a dot.'; return 1 ;;
    [Tt][Ee][Mm][Pp]) fail '"temp" is reserved for the raw notes.'; return 1 ;;
  esac
}

# Sets `current` to the folder that the user selects.
select_folder() {
  current="$data_dir"
  local folders folder i
  while true; do
    folders=()
    for folder in "$current"/*/; do
      folder="$(basename "$folder")"
      [ "$folder" = temp ] || folders+=("$folder")
    done
    printf '\nCurrent folder: data%s\n' "${current#"$data_dir"}"
    for ((i = 0; i < ${#folders[@]}; i++)); do printf '  %d) %s\n' "$((i + 1))" "${folders[i]}"; done
    printf '  s) Create the exam note here\n  n) New folder\n'
    [ "$current" = "$data_dir" ] || printf '  u) Up\n'
    printf '  q) Quit\n'
    ask 'Selection'
    case "$reply" in
      [sS]) return ;;
      [qQ]) exit 0 ;;
      [nN])
        ask_field 'Folder name' is_folder_name ''
        mkdir -p "$current/$reply"
        [ "$reply" = . ] || current="$current/$reply" ;;
      [uU]) [ "$current" = "$data_dir" ] || current="$(dirname "$current")" ;;
      *)
        if [[ "$reply" =~ ^[0-9]{1,4}$ ]] && (( 10#$reply >= 1 && 10#$reply <= ${#folders[@]} )); then
          current="$current/${folders[10#$reply - 1]}"
        else
          fail 'Unknown selection.'
        fi ;;
    esac
  done
}

# write_page <file> <title>
write_page() {
  {
    printf '#meta\ntitle: %s\n%s#metae\n\n# %s\n' "$2" "$fields" "$2"
  } > "$1"
}

select_folder

printf '\nMetadata (leave optional fields empty to omit them)\n'
fields=''
language=''
ask_field 'Title' is_title ''
title="$reply"
today="$(date +%Y-%m-%d)"
while IFS='|' read -r name label check default <&3; do
  ask_field "$label" "$check" "$default"
  if [ "$name" = language ]; then language="$reply"; fi
  if [ -n "$reply" ]; then fields+="$name: $reply"$'\n'; fi
done 3<<FIELDS
subject|Subject|is_required|
topic|Topic (optional)|any_value|
description|Description (optional)|any_value|
tags|Tags, separated by commas (optional)|any_value|
author|Author (optional)|any_value|
language|Language|is_language|de
created|Created|is_date|$today
updated|Updated|is_date|$today
exam|Exam date, YYYY-MM-DD (optional)|is_date|
difficulty|Difficulty, 1 to 5 (optional)|is_difficulty|
FIELDS

default_folder="$(printf '%s' "$title" | sed -e 's/[<>:"/\\|?*]/-/g' -e 's/[. ]*$//')"
while true; do
  ask_field 'Folder name, or . for the selected folder' is_folder_name "$default_folder"
  target="$current"
  [ "$reply" = . ] || target="$current/$reply"
  if [ "$target" = "$data_dir" ]; then
    fail 'An exam note needs its own folder inside data.'
  elif [ -e "$target/1-SUMMARY.mdp" ] || [ -e "$target/2-EXAM.mdp" ]; then
    fail 'This folder already contains an exam note.'
  else
    break
  fi
done

suffix='Exam'
case "$language" in [dD][eE]|[dD][eE]-*) suffix='Prüfung' ;; esac

mkdir -p "$target/temp"
write_page "$target/1-SUMMARY.mdp" "$title"
write_page "$target/2-EXAM.mdp" "$title – $suffix"

printf '\nCreated the exam note in %s\nPlace the raw notes in %s\n' "$target" "$target/temp"
