@echo off
rem Starts the MCP server with the Python of this machine. macOS and Linux run mcp-server.
rem Each name is tried first, because python.exe can be the stand-in that only points to the Microsoft Store.
setlocal
set PYTHON_MANAGER_AUTOMATIC_INSTALL=false
for %%P in (python python3 "py -3") do (
  %%~P -c "import sys; sys.exit(sys.version_info < (3, 9))" <nul >nul 2>nul && (
    %%~P "%~dp0mcp_server.py"
    exit /b
  )
)
echo gamedev-superpowers: the MCP server needs Python 3.9 or newer. The skills work without it. 1>&2
exit /b 1
