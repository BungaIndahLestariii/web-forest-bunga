(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Entry point aplikasi game.
     * Menjalankan inisialisasi setelah seluruh dokumen HTML siap.
     */
    function bootstrap() {
        try {
            const game = new WebForest.Game(WebForest.GAME_CONFIG);
            WebForest.instance = game;
            game.init().catch((error) => {
                global.console.error("Gagal menginisialisasi game:", error);
            });
        } catch (error) {
            global.console.error("Kesalahan fatal saat memulai aplikasi:", error);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootstrap);
    } else {
        bootstrap();
    }
})(window);
