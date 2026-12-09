COUNTERSPELL TRAINER — RealFoxes
Windows server companion for the DMM menu addon

ENGLISH

Requirements: Windows 10/11 x64, Deadlock installed through Steam.
Node.js, npm, a developer SDK and administrator rights are not required.
The first start may download the matching Modlock host from its official release.

1. Extract this whole ZIP to a permanent writable folder. Do not import this
   server ZIP into DMM: DMM does not run bundled server applications.
2. Separately import the matching Counterspell-Trainer-*-DMM.zip in DMM:
   Mods Library > Add Local Mod. Enable its VPK.
3. Run Start-Server.cmd from this folder and wait for "Server ready".
4. In DMM choose Launch Modded. In the hideout press Esc > Counterspell Trainer.
5. Hold Tab to configure heroes and abilities. Click Start and release Tab.
6. Leave the training session before running Stop-Server.cmd.

Run Start-Server.cmd before each training session. Keep the extracted folder:
the server stops when you run Stop-Server.cmd, not when the startup window closes.
It uses game port 27067 and a local control endpoint on 127.0.0.1:27068.
Readiness and errors are saved in .runtime/server.log. Do not publish this log.
If another copy owns the port, stop that copy using its own Stop script first.
Stopping the server and starting it again applies an update to the mod code.

The training rules run on your local server. For ordinary matches, leave the
session and stop this server. Disable the menu addon in DMM to remove its button.
Modlock also mounts its own renderer resources while preparing the server.
This launcher does not install the DMM menu or replace DMM's profile settings.

This is a prototype. The catalog contains 44 heroes and 176 main ability slots;
passive and known utility slots are locked. Eleven abilities have passed real
hit/block tests. Other abilities are marked unverified and may need more work.
The blue timeline window starts as a prediction, then learns from real impacts.
The menu addon replaces hud_escape_menu; other mods changing that same layout
may conflict. Review DMM's load order and conflict warnings.

If the connection fails, make sure Start-Server.cmd reported "Server ready".
If the button is missing, close Deadlock, enable the DMM addon, review conflicting
menu mods, and launch the game again. An ordinary "map dl_midtown" command does
not start this trainer. The game and mod files can change after Deadlock updates.

RUSSIAN

Требования: Windows 10/11 x64 и Deadlock, установленный через Steam.
Node.js, npm, SDK и права администратора не нужны. При первом запуске Modlock
может скачать подходящую серверную часть из своего официального релиза.

1. Распакуй этот архив целиком в постоянную папку с правом записи.
   Серверный ZIP не нужно импортировать в DMM.
2. Отдельный архив Counterspell-Trainer-*-DMM.zip добавь через
   Mods Library > Add Local Mod в DMM и включи VPK.
3. Запусти Start-Server.cmd и дождись сообщения Server ready.
4. В DMM нажми Launch Modded. В убежище: Esc > Counterspell Trainer.
5. Удерживай Tab для настроек, нажми Начать и отпусти Tab.
6. Перед остановкой выйди из тренировки и запусти Stop-Server.cmd.

Start-Server.cmd нужен перед каждым сеансом. Закрытие его окна не выключает
сервер: для этого служит Stop-Server.cmd. Папку после распаковки нужно сохранить.
Журнал ошибок: .runtime/server.log. Не включай его в публичные архивы.

Для обычного матча выйди из тренировки и останови сервер. Кнопку можно убрать,
выключив мод меню в DMM. Тренировочные правила работают на локальном сервере.
В составе есть Modlock 0.1.136; лицензия находится в папке licenses.

Каталог полный по основным слотам текущей сборки, но не все способности уже
проверены. Подтверждены 11; остальные помечены в настройках. Мод меню может
конфликтовать с другими модами, меняющими меню по Esc. После обновлений Deadlock
может потребоваться новый релиз тренажёра.
