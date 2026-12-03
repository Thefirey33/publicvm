@echo off
setlocal

set "TARGET_USER=PublicVMUser"

net user "%TARGET_USER%" "%TARGET_USER%" /add
net localgroup "Remote Desktop Users" "%TARGET_USER%" /add
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon" /v AutoAdminLogon /t REG_SZ /d "0" /f
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon" /v DefaultDomainName /t REG_SZ /d "%COMPUTERNAME%" /f

for /f "usebackq delims=" %%S in (`powershell -NoProfile -Command "$sid = (New-Object System.Security.Principal.NTAccount('%TARGET_USER%')).Translate([System.Security.Principal.SecurityIdentifier]).Value; Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; using System.Text; public class U { [DllImport(\"userenv.dll\", CharSet = CharSet.Unicode)] public static extern int CreateProfile(string s, string u, StringBuilder p, uint c); }'; $sb = New-Object System.Text.StringBuilder 260; [U]::CreateProfile($sid, '%TARGET_USER%', $sb, 260) | Out-Null; $sid"`) do set "USERSID=%%S"

echo Target User SID: %USERSID%

reg load "HKEY_USERS\%USERSID%" "C:\Users\%TARGET_USER%\NTUSER.DAT"
reg add "HKLM\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v NoClose /t REG_DWORD /d 1 /f
reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v NoDisconnect /t REG_DWORD /d 1 /f
reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v ConsentPromptBehaviorUser /t REG_DWORD /d 1 /f
reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v PromptOnSecureDesktop /t REG_DWORD /d 1 /f

:: PublicVM Fair Use Policy Registration
:: This is where the Fair Use Policy of the PublicVM is added in.
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\System" /v DisableRegistryTools /t REG_DWORD /d 1 /f
reg add "HKEY_USERS\%USERSID%\Software\Policies\Microsoft\Windows\System" /v DisableCMD /t REG_DWORD /d 2 /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v DisallowRun /t REG_DWORD /d 1 /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\DisallowRun" /v 1 /t REG_SZ /d "mmc.exe" /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\DisallowRun" /v 2 /t REG_SZ /d "powershell.exe" /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\DisallowRun" /v 3 /t REG_SZ /d "powershell_ise.exe" /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\DisallowRun" /v 4 /t REG_SZ /d "pwsh.exe" /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\DisallowRun" /v 5 /t REG_SZ /d "shutdown.exe" /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\System" /v DisableLockWorkstation /t REG_DWORD /d 1 /f
reg add "HKEY_USERS\%USERSID%\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v StartMenuLogOff /t REG_DWORD /d 1 /f

reg unload "HKEY_USERS\%USERSID%"

certutil -addstore -f "Root" "%~dp0cert\mitmproxy-ca-cert.cer"
gpupdate /force

pause
shutdown /r /t 0
