' Abre a Colmeia no navegador e, se ela estiver parada, liga antes (escondida, saida em painel.log).
' Com o nome de uma sessao salva do PuTTY (wscript abrir.vbs NomeDaSessao), o canvas ja abre com um Claude e esse
' PuTTY ligados, num frame; se o par ja existe, so vai ate ele. Bom para um atalho na Area de Trabalho.
Option Explicit
Dim sh, fs, pasta, url, chave, i, porta, re, achou
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
pasta = fs.GetParentFolderName(WScript.ScriptFullName)
' a porta das Configuracoes (Acesso e seguranca), gravada em .ajustes.json; sem ela, a 5190
porta = "5190"
If fs.FileExists(pasta & "\.ajustes.json") Then
  Set re = New RegExp
  re.Pattern = """porta""\s*:\s*(\d+)"
  Set achou = re.Execute(fs.OpenTextFile(pasta & "\.ajustes.json").ReadAll)
  If achou.Count > 0 Then porta = achou(0).SubMatches(0)
End If

Function noAr()
  Dim h
  On Error Resume Next
  Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 2000, 2000, 2000, 2000
  h.open "GET", "http://127.0.0.1:" & porta & "/", False
  h.send
  noAr = (Err.Number = 0 And h.status = 200)
End Function

If Not noAr() Then
  sh.CurrentDirectory = pasta
  sh.Run "cmd /c node node_modules\vite\bin\vite.js >> painel.log 2>&1", 0, False
  For i = 1 To 90
    WScript.Sleep 1000
    If noAr() Then Exit For
  Next
  If Not noAr() Then
    MsgBox "A Colmeia nao subiu em 90 segundos. Veja o painel.log em " & pasta, vbExclamation, "Colmeia"
    WScript.Quit 1
  End If
End If

chave = fs.OpenTextFile(pasta & "\.chave").ReadAll
chave = Trim(Replace(Replace(chave, vbCr, ""), vbLf, ""))
url = "http://localhost:" & porta & "/?chave=" & chave
' shortcut: o Escape do VBScript so codifica certo nome de sessao sem acento; trocar se aparecer sessao com acento
If WScript.Arguments.Count > 0 Then url = url & "&servidor=" & Escape(WScript.Arguments(0))
sh.Run """" & url & """"
