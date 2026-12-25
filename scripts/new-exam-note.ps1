# Creates the folder, the pages and the `temp` folder of a new exam note in app/data,
# and opens `temp` in Explorer. Then runs Claude Code on it, and offers to commit and push the
# notes. Keep the behavior in sync with new-exam-note.sh.
# This file is ASCII only: Windows PowerShell 5.1 misreads UTF-8 scripts without a BOM.
$ErrorActionPreference = 'Stop'

$repoDir = Split-Path -Parent $PSScriptRoot
$dataDir = (Resolve-Path -LiteralPath (Join-Path $repoDir 'app/data')).ProviderPath

function Show-Problem([string]$Message) { Write-Host $Message -ForegroundColor Yellow }

# Reads a trimmed line. The script ends when the input does.
function Read-Line([string]$Label) {
    $line = Read-Host $Label
    if ($null -eq $line) { throw 'Cancelled.' }
    return $line.Trim()
}

# Repeats until the value is valid. A check returns what is wrong with the value, or nothing.
function Read-Field([string]$Label, [scriptblock]$Check, [string]$Default = '') {
    if ($Default) { $Label = "$Label [$Default]" }
    while ($true) {
        $value = Read-Line $Label
        if (-not $value) { $value = $Default }
        $problem = & $Check $value
        if (-not $problem) { return $value }
        Show-Problem $problem
    }
}

$anyValue = { }
$isRequired = { param($value) if (-not $value) { 'A value is required.' } }

$isTitle = {
    param($value)
    if (-not $value) { return 'A value is required.' }
    if ($value -match '[#\[\]<]') { return 'The title must not contain #, [, ] or <.' }
    $used = @(Get-ChildItem -LiteralPath $dataDir -Recurse -File -Filter '*.mdp' |
        ForEach-Object { Get-Content -LiteralPath $_.FullName -Encoding UTF8 } |
        ForEach-Object { if ($_ -match '^\s*title:\s*(.*?)\s*$') { $Matches[1] } })
    if ($used -contains $value) { return "The title `"$value`" is already in use." }
}

$isLanguage = {
    param($value)
    if ($value -and $value -notmatch '^[a-z]{2,3}(-[a-z0-9]{2,8})*$') { 'Enter a language code, such as de.' }
}

$isDate = {
    param($value)
    $date = [datetime]::MinValue
    $culture = [Globalization.CultureInfo]::InvariantCulture
    if ($value -and -not [datetime]::TryParseExact($value, 'yyyy-MM-dd', $culture, 'None', [ref]$date)) {
        'Enter an existing date as YYYY-MM-DD.'
    }
}

$isDifficulty = { param($value) if ($value -and $value -notmatch '^[1-5]$') { 'Enter a whole number from 1 to 5.' } }

$isFolderName = {
    param($value)
    if (-not $value) { return 'A value is required.' }
    if ($value -eq '.') { return }
    if ($value -match '[<>:"/\\|?*]|\.$') { return 'The name must not contain < > : " / \ | ? * or end with a dot.' }
    if ($value -eq 'temp') { return '"temp" is reserved for the raw notes.' }
}

# Returns the folder that the user selects, or $null when the user quits.
function Select-Folder {
    $current = $dataDir
    while ($true) {
        $folders = @(Get-ChildItem -LiteralPath $current -Directory | Where-Object Name -ne 'temp' | Sort-Object Name)
        Write-Host "`nCurrent folder: data$($current.Substring($dataDir.Length))"
        for ($i = 0; $i -lt $folders.Count; $i++) { Write-Host "  $($i + 1)) $($folders[$i].Name)" }
        Write-Host "  s) Create the exam note here`n  n) New folder"
        if ($current -ne $dataDir) { Write-Host '  u) Up' }
        Write-Host '  q) Quit'

        $choice = Read-Line 'Selection'
        if ($choice -eq 's') { return $current }
        elseif ($choice -eq 'q') { return $null }
        elseif ($choice -eq 'n') {
            $name = Read-Field 'Folder name' $isFolderName
            if ($name -ne '.') {
                $current = Join-Path $current $name
                [void][IO.Directory]::CreateDirectory($current)
            }
        }
        elseif ($choice -eq 'u') { if ($current -ne $dataDir) { $current = Split-Path -Parent $current } }
        elseif ($choice -match '^[0-9]{1,4}$' -and [int]$choice -ge 1 -and [int]$choice -le $folders.Count) {
            $current = $folders[[int]$choice - 1].FullName
        }
        else { Show-Problem 'Unknown selection.' }
    }
}

function Write-Page([string]$Path, [string]$Title, [string[]]$Fields) {
    $lines = @('#meta', "title: $Title") + $Fields + @('#metae', '', "# $Title", '')
    # WriteAllText writes UTF-8 without a BOM in every PowerShell version.
    [IO.File]::WriteAllText($Path, ($lines -join "`n"))
}

$parent = Select-Folder
if ($null -eq $parent) { return }

Write-Host "`nMetadata (leave optional fields empty to omit them)"
$today = (Get-Date).ToString('yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
$title = Read-Field 'Title' $isTitle
$meta = [ordered]@{
    subject     = Read-Field 'Subject' $isRequired
    topic       = Read-Field 'Topic (optional)' $anyValue
    description = Read-Field 'Description (optional)' $anyValue
    tags        = Read-Field 'Tags, separated by commas (optional)' $anyValue
    author      = Read-Field 'Author (optional)' $anyValue
    language    = Read-Field 'Language' $isLanguage 'de'
    created     = Read-Field 'Created' $isDate $today
    updated     = Read-Field 'Updated' $isDate $today
    exam        = Read-Field 'Exam date, YYYY-MM-DD (optional)' $isDate
    difficulty  = Read-Field 'Difficulty, 1 to 5 (optional)' $isDifficulty
}
$fields = @($meta.GetEnumerator() | Where-Object Value | ForEach-Object { "$($_.Key): $($_.Value)" })

$defaultFolder = ($title -replace '[<>:"/\\|?*]', '-') -replace '[. ]+$', ''
while ($true) {
    $name = Read-Field 'Folder name, or . for the selected folder' $isFolderName $defaultFolder
    $target = if ($name -eq '.') { $parent } else { Join-Path $parent $name }
    $summary = Join-Path $target '1-SUMMARY.mdp'
    $exam = Join-Path $target '2-EXAM.mdp'
    if ($target -eq $dataDir) { Show-Problem 'An exam note needs its own folder inside data.' }
    elseif ((Test-Path -LiteralPath $summary) -or (Test-Path -LiteralPath $exam)) {
        Show-Problem 'This folder already contains an exam note.'
    }
    else { break }
}

$temp = Join-Path $target 'temp'
[void][IO.Directory]::CreateDirectory($temp)
Write-Page $summary $title $fields
Write-Page $exam $title $fields

Write-Host "`nCreated the exam note in $target`nPlace the raw notes in $temp"
Invoke-Item -LiteralPath $temp

$defaultMessage = 'update: exam notes'

# Runs Claude Code in the repository until the user closes it.
 function Invoke-Claude([string[]]$Arguments) {
    if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
        Show-Problem 'The command "claude" was not found. Install Claude Code, or add it to PATH.'
        return
    }
    Push-Location -LiteralPath $repoDir
    try {
        & claude @Arguments
        if ($LASTEXITCODE -ne 0) { Show-Problem 'Claude Code ended with an error.' }
    }
    finally { Pop-Location }
}

function Start-Claude {
    $script:sessionId = [guid]::NewGuid().ToString()
    $folder = 'app/data' + $target.Substring($dataDir.Length).Replace('\', '/')
    Invoke-Claude '--session-id', $script:sessionId, "Follow EXAM_NOTE_WORKFLOW.md to write the exam note in this folder: $folder"
}

# Lets the user edit a line that already contains $Text. Read-Host cannot do that.
function Edit-Line([string]$Text) {
    # Without a console, there are no keys to read.
    if ([Console]::IsInputRedirected) { return Read-Line '>' }

    [Console]::Write('> ')
    $left = [Console]::CursorLeft
    $width = [Math]::Max(1, [Console]::WindowWidth - $left - 1)
    $cursor = $Text.Length
    while ($true) {
        # A line that is longer than the window scrolls with the cursor.
        $start = [Math]::Max(0, $cursor - $width + 1)
        $visible = $Text.Substring($start, [Math]::Min($width, $Text.Length - $start))
        [Console]::CursorLeft = $left
        [Console]::Write($visible.PadRight($width))
        [Console]::CursorLeft = $left + $cursor - $start

        $key = [Console]::ReadKey($true)
        switch ($key.Key) {
            'Enter' { [Console]::WriteLine(); return $Text.Trim() }
            'Escape' { $Text = ''; $cursor = 0 }
            'LeftArrow' { if ($cursor -gt 0) { $cursor-- } }
            'RightArrow' { if ($cursor -lt $Text.Length) { $cursor++ } }
            'Home' { $cursor = 0 }
            'End' { $cursor = $Text.Length }
            'Backspace' { if ($cursor -gt 0) { $cursor--; $Text = $Text.Remove($cursor, 1) } }
            'Delete' { if ($cursor -lt $Text.Length) { $Text = $Text.Remove($cursor, 1) } }
            default {
                if (-not [char]::IsControl($key.KeyChar)) {
                    $Text = $Text.Insert($cursor, [string]$key.KeyChar)
                    $cursor++
                }
            }
        }
    }
}

# Commits all changes in app/data, and nothing else, then pushes main.
function Publish-Notes {
    $branch = git -C $repoDir branch --show-current
    if ($LASTEXITCODE -ne 0) { return }
    if ($branch -cne 'main') {
        Show-Problem "The current branch is `"$branch`". Switch to main first."
        return
    }
    $changes = @(git -C $repoDir status --short --untracked-files=all -- app/data)
    if ($LASTEXITCODE -ne 0) { return }
    $commits = @(git -C $repoDir log --oneline origin/main..main)
    if ($LASTEXITCODE -ne 0) { return }
    if ($changes.Count + $commits.Count -eq 0) {
        Write-Host 'There is nothing to commit or push.'
        return
    }
    if ($commits.Count -gt 0) { Write-Host "`nEarlier commits that are pushed too:`n$($commits -join "`n")" }

    # Without changes, only push: an earlier push may have failed.
    if ($changes.Count -gt 0) {
        Write-Host "`nChanges in app/data:`n$($changes -join "`n")`n"
        Write-Host 'Commit message (Enter commits and pushes, an empty message cancels):'
        $message = Edit-Line $defaultMessage
        if (-not $message) { return }

        git -C $repoDir add --all -- app/data
        if ($LASTEXITCODE -ne 0) { return }
        # A file, because Windows PowerShell 5.1 does not escape quotation marks in arguments.
        $messageFile = [IO.Path]::GetTempFileName()
        try {
            [IO.File]::WriteAllText($messageFile, $message)
            git -C $repoDir commit -F $messageFile -- app/data
            $isCommitted = $LASTEXITCODE -eq 0
        }
        finally { Remove-Item -LiteralPath $messageFile }
        if (-not $isCommitted) { Show-Problem 'The commit failed.'; return }
    }
    git -C $repoDir push origin main
    if ($LASTEXITCODE -eq 0) { Write-Host 'Pushed to origin main.' }
    else { Show-Problem 'The push failed. The commit is kept; select this option again to retry.' }
}

[void](Read-Line 'Press Enter to open Claude Code once the notes are in temp')
Start-Claude

while ($true) {
    Write-Host "`nExam note: $title`n  c) Continue the Claude Code session`n  n) Start a new Claude Code session"
    Write-Host "  p) Commit the changes in app/data and push to origin main`n  q) Quit"
    $choice = Read-Line 'Selection'
    if ($choice -eq 'c') { Invoke-Claude '--resume', $script:sessionId }
    elseif ($choice -eq 'n') { Start-Claude }
    elseif ($choice -eq 'p') { Publish-Notes }
    elseif ($choice -eq 'q') { return }
    else { Show-Problem 'Unknown selection.' }
}
