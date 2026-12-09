(function () {
    var context = $.GetContextPanel();
    var attempts = 0;
    $.CounterspellTrainerConnect = function () {
        var root = context;
        while (root.GetParent()) root = root.GetParent();
        if (!root.FindChildTraverse('ModlockUi')) {
            var hud = context;
            while (hud.GetParent() && hud.paneltype !== 'CitadelHud') hud = hud.GetParent();
            var host = hud.FindChildTraverse('CounterspellTrainerUiHost');
            if (!host) {
                host = $.CreatePanel('Panel', hud, 'CounterspellTrainerUiHost');
                host.hittest = false;
                host.SetAttributeString('modlock_bridge', 'https://hyperline.gg/app/relay/bridge.html?port=4320');
                host.BLoadLayout('file://{resources}/layout/modlock/ui.xml', false, false);
                $.Msg('[Counterspell Trainer] interface renderer booted');
            }
        }
        $.Msg('[Counterspell Trainer] connect requested');
        $.DispatchEvent('CitadelConCommand', 'connect 127.0.0.1:27067');
    };
    function inspect() {
        if (!context || !context.IsValid()) return;
        var button = context.FindChildTraverse('CounterspellTrainer');
        if (attempts === 0) $.Msg('[Counterspell Trainer] escape layout revision 3 loaded; button=' + Boolean(button));
        if (button && button.actuallayoutwidth > 0 && button.actuallayoutheight > 0) {
            $.Msg('[Counterspell Trainer] button laid out ' + button.actuallayoutwidth + 'x' + button.actuallayoutheight);
            return;
        }
        attempts++;
        if (attempts < 60) $.Schedule(1, inspect);
    }
    $.Schedule(0.5, inspect);
})();
