const { app, BrowserWindow } = require("electron");

let splashWindow;
let loginWindow;

app.whenReady().then(() => {
    // Crear ventana de splash
    splashWindow = new BrowserWindow({
        width: 400,
        height: 300,
        frame: false,  // Sin barra de título
        alwaysOnTop: true, // Mantener arriba
        transparent: true, // Fondo transparente si es necesario
        webPreferences: {
            nodeIntegration: false,
        },
    });

    splashWindow.loadFile("splash.html");

    // Después de 3 segundos, cerrar splash y abrir login
    setTimeout(() => {
        splashWindow.close();

        loginWindow = new BrowserWindow({
            width: 800,
            height: 600,
            webPreferences: {
                nodeIntegration: true,
            },
        });

        loginWindow.loadFile("login.html");
    }, 3000);
});
