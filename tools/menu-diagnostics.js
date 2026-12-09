(function () {
    var context = $.GetContextPanel();
    var attempts = 0;
    function ensureRenderer() {
        var hud = context;
        while (hud.GetParent() && hud.paneltype !== 'CitadelHud') hud = hud.GetParent();
        var host = hud.FindChildTraverse('CounterspellTrainerUiHost');
        if (!host || !host.IsValid()) {
            // A ModlockUi elsewhere can belong to a hidden news layout. Its
            // presence does not prove that its HTML bridge is running.
            var previous = hud.FindChildTraverse('ModlockUi');
            if (previous && previous.IsValid()) previous.visible = false;
            host = $.CreatePanel('Panel', hud, 'CounterspellTrainerUiHost');
            host.hittest = false;
            host.visible = true;
            host.style.width = '2px';
            host.style.height = '2px';
            host.SetAttributeString('modlock_bridge', 'https://hyperline.gg/app/relay/bridge.html?port=4320');
            if (!host.BLoadLayout('file://{resources}/layout/modlock/ui.xml', false, false)) {
                $.Msg('[Counterspell Trainer] interface renderer layout failed');
                host.DeleteAsync(0);
                return;
            }
            $.Msg('[Counterspell Trainer] interface renderer booted in HUD');
            $.Schedule(0, function () {
                if (!host.IsValid()) return;
                var state = host.FindChildTraverse('ModlockUiState');
                if (!state) { $.Msg('[Counterspell Trainer] interface bridge panel missing'); return; }
                var received = false;
                $.RegisterEventHandler('HTMLTitle', state, function (_, title) {
                    if (!received && title.indexOf('modlock:frame:') === 0) {
                        received = true;
                        $.Msg('[Counterspell Trainer] interface frame received');
                    }
                    return false;
                });
            });
        }
    }
    $.CounterspellTrainerConnect = function () {
        ensureRenderer();
        $.Msg('[Counterspell Trainer] connect requested');
        $.DispatchEvent('CitadelConCommand', 'connect 127.0.0.1:27067');
    };
    function inspect() {
        if (!context || !context.IsValid()) return;
        var button = context.FindChildTraverse('CounterspellTrainer');
        if (attempts === 0) $.Msg('[Counterspell Trainer] escape layout revision 4 loaded; button=' + Boolean(button));
        if (button && button.actuallayoutwidth > 0 && button.actuallayoutheight > 0) {
            $.Msg('[Counterspell Trainer] button laid out ' + button.actuallayoutwidth + 'x' + button.actuallayoutheight);
            return;
        }
        attempts++;
        if (attempts < 60) $.Schedule(1, inspect);
    }
    $.Schedule(0.5, inspect);
})();
