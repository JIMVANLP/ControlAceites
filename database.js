const mysql = require("mysql2");

// Conectar a MySQL sin base de datos primero
const connection = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "", // Deja vacío si usas XAMPP
});

// Crear la base de datos si no existe
connection.query("CREATE DATABASE IF NOT EXISTS almacen", (err) => {
    if (err) {
        console.error("Error creando la base de datos:", err);
        return;
    }
    console.log("Base de datos 'almacen' lista.");
});

// Conectar a la base de datos recién creada
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "almacen"
});

db.connect((err) => {
    if (err) {
        console.error("Error conectando a MySQL:", err);
        return;
    }
    console.log("Conectado a la base de datos 'almacen'.");
    
    // Crear la tabla de usuarios si no existe
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS usuarios (
            id INT AUTO_INCREMENT PRIMARY KEY,
            usuario VARCHAR(50) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            rol ENUM('admin', 'usuario') NOT NULL DEFAULT 'usuario'
        )
    `;
    db.query(createUsersTable, (err) => {
        if (err) {
            console.error("Error creando la tabla de usuarios:", err);
            return;
        }
        console.log("Tabla 'usuarios' lista.");

        // Verificar si la columna 'rol' existe, si no, la agrega
        const checkColumn = "SHOW COLUMNS FROM usuarios LIKE 'rol'";
        db.query(checkColumn, (err, results) => {
            if (err) {
                console.error("Error verificando la columna 'rol':", err);
                return;
            }

            if (results.length === 0) {
                console.log("Columna 'rol' no encontrada. Agregando...");
                db.query("ALTER TABLE usuarios ADD COLUMN rol ENUM('admin', 'usuario') NOT NULL DEFAULT 'usuario'", (err) => {
                    if (err) {
                        console.error("Error agregando la columna 'rol':", err);
                        return;
                    }
                    console.log("Columna 'rol' agregada correctamente.");
                });
            }
        });

    // Insertar usuario admin si no existe
        const insertAdmin = `
            INSERT INTO usuarios (usuario, password, rol)
            VALUES ('admin', '12345', 'admin')
            ON DUPLICATE KEY UPDATE usuario = usuario;
        `;
        db.query(insertAdmin, (err) => {
            if (err) {
                console.error("Error insertando usuario admin:", err);
                return;
            }
            console.log("Usuario admin listo.");
        });

    });
});

module.exports = db;
