@echo off
setlocal
cd /d "%~dp0"
if not exist "prompt.txt" copy /Y "examples\200k.txt" "prompt.txt" >nul
echo Sua prompt.txt, luu lai va dong Notepad de tao clip.
start "" /wait notepad.exe "prompt.txt"
set "XUONG_OUT=ket-qua\clip-%RANDOM%-%RANDOM%"
where py >nul 2>&1
if errorlevel 1 goto plain
py "%~dp0xuong.py" --prompt-file "%~dp0prompt.txt" --ask-models --out "%XUONG_OUT%"
goto result
:plain
python "%~dp0xuong.py" --prompt-file "%~dp0prompt.txt" --ask-models --out "%XUONG_OUT%"
:result
if errorlevel 1 goto error
start "" explorer.exe "%XUONG_OUT%"
goto stop
:error
echo Khong tao duoc clip. Xem loi o tren va BAT-DAU.md.
:stop
pause
