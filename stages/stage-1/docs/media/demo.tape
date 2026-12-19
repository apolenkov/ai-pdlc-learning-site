# Demo for README.md. Run from the repository root of a full clone: vhs docs/media/demo.tape
Output docs/media/demo.gif
Set Shell "bash"
Set FontSize 17
Set Width 992
Set Height 432
Set Padding 16
Set Theme "Builtin Dark"
Set TypingSpeed 15ms

Hide
Type "export PS1='$ '; clear"
Enter
Show
Type "# Шаг 1. Из запроса в проверяемое требование"
Enter
Type "grep -A2 '«После неверного' request-and-answers.md"
Enter
Sleep 4s

Hide
Type "clear"
Enter
Show
Type "# Что должен увидеть клиент: образец замысла"
Enter
Type "grep -A2 '^- После расчёта 120' examples/clear-calculation-result.md"
Enter
Sleep 4s

Hide
Type "clear"
Enter
Show
Type "# Правило и сценарий в разобранном примере"
Enter
Type "git diff -U0 origin/main origin/course/example/stage-1-error-result \"
Enter
Type "  -- specification.md | grep -E '^\+(При|\| Успешный)'"
Enter
Sleep 6s
