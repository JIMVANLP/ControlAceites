const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const mysql = require("mysql2");

const app = express();
app.use(cors());
app.use(express.json());
app.use(bodyParser.json());

// 🔹 Conexión única a MySQL
const db = mysql.createConnection({
    host: "localhost",
    user: "root", // Cambia si usas otro usuario
    password: "", // Agrega tu contraseña si tienes
});

// 📌 Conectar a MySQL y asegurar la base de datos
db.connect(err => {
    if (err) {
        console.error("Error conectando a MySQL:", err);
        return;
    }
    console.log("Conectado a MySQL.");

    // 📌 Crear la base de datos si no existe
    db.query("CREATE DATABASE IF NOT EXISTS almacen", (err) => {
        if (err) {
            console.error("Error creando la base de datos:", err);
            return;
        }
        console.log("Base de datos 'almacen' lista.");

        // 🔹 Seleccionar la base de datos
        db.changeUser({ database: "almacen" }, (err) => {
            if (err) {
                console.error("Error seleccionando la base de datos:", err);
                return;
            }
            console.log("Usando base de datos 'almacen'.");

            // 📌 Crear tabla 'usuarios' si no existe
            const createUsersTable = `
                CREATE TABLE IF NOT EXISTS usuarios (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    usuario VARCHAR(50) NOT NULL UNIQUE,
                    password VARCHAR(255) NOT NULL,
                    rol ENUM('admin', 'usuario') NOT NULL DEFAULT 'usuario'
                );
            `;
            db.query(createUsersTable, err => {
                if (err) console.error("Error creando tabla 'usuarios':", err);
                else console.log("Tabla 'usuarios' lista.");
            });

            // 📌 Crear tabla 'aceites' si no existe
            const createTable = `
                CREATE TABLE IF NOT EXISTS aceites (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    nombre VARCHAR(255) NOT NULL,
                    tipo VARCHAR(255) NOT NULL,
                    stock INT NOT NULL
                );
            `;
            db.query(createTable, err => {
                if (err) console.error("Error creando tabla 'aceites':", err);
                else console.log("Tabla 'aceites' lista.");
            });

            // Crear tabla 'entradas' si no existe
            const createEntradasTable = `
            CREATE TABLE IF NOT EXISTS entradas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                aceite_id INT,
                cantidad INT NOT NULL,
                costo DECIMAL(10, 2) NOT NULL,
                fecha DATE NOT NULL,
                FOREIGN KEY (aceite_id) REFERENCES aceites(id)
            );
            `;
            db.query(createEntradasTable, err => {
            if (err) console.error("Error creando tabla 'entradas':", err);
            else console.log("Tabla 'entradas' lista.");
            });

            // 📌 Crear tabla 'salidas' si no existe
            const createSalidasTable = `
            CREATE TABLE IF NOT EXISTS salidas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                aceite_id INT,
                cantidad INT NOT NULL,
                fecha DATETIME NOT NULL,
                maquina VARCHAR(255) NOT NULL, -- Nuevo campo agregado
                FOREIGN KEY (aceite_id) REFERENCES aceites(id)
            );
            `;
            db.query(createSalidasTable, err => {
                if (err) console.error("Error creando tabla 'salidas':", err);
                else console.log("Tabla 'salidas' lista.");
            });

            // 📌 Crear tabla 'maquinas' si no existe
            const createMachinesTable = `
            CREATE TABLE IF NOT EXISTS maquinas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                numero_maquina VARCHAR(50) NOT NULL UNIQUE
            );
            `;
            db.query(createMachinesTable, err => {
            if (err) console.error("Error creando tabla 'maquinas':", err);
            else console.log("Tabla 'maquinas' lista.");
            });


            // 📌 Verificar si el usuario admin ya existe, si no, crear uno
            db.query("SELECT * FROM usuarios WHERE usuario = 'admin'", (err, results) => {
                if (err) {
                    console.error("Error verificando usuario admin:", err);
                } else if (results.length === 0) {
                    // El usuario no existe, insertamos el usuario admin
                    const insertAdmin = `
                        INSERT INTO usuarios (usuario, password, rol)
                        VALUES ('admin', '12345', 'admin');
                    `;
                    db.query(insertAdmin, (err) => {
                        if (err) {
                            console.error("Error insertando usuario admin:", err);
                        } else {
                            console.log("Usuario admin creado.");
                        }
                    });
                } else {
                    console.log("El usuario admin ya existe.");
                }
            });
        });
    });
});

// 📌 Endpoint para login
app.post("/login", (req, res) => {
    const { usuario, password } = req.body;

    const sql = "SELECT * FROM usuarios WHERE usuario = ? AND password = ?";
    db.query(sql, [usuario, password], (err, results) => {
        if (err) {
            res.status(500).json({ error: "Error en la consulta" });
            return;
        }

        if (results.length > 0) {
            const user = results[0];
            res.json({ success: true, message: "Login exitoso", rol: user.rol });
        } else {
            res.json({ success: false, message: "Usuario o contraseña incorrectos" });
        }
    });
});

// 📌 Endpoint para obtener aceites
app.get("/aceites", (req, res) => {
    //console.log("Solicitud recibida en /aceites");
    db.query("SELECT * FROM aceites", (err, results) => {
        if (err) {
            console.error("Error obteniendo aceites:", err);
            res.status(500).json({ error: "Error en el servidor" });
            return;
        }
        res.json(results);
    });
});

// 📌 Endpoint para agregar un nuevo aceite
app.post("/aceites", (req, res) => {
    const { nombre, tipo, stock } = req.body;
    if (!nombre || !tipo || !stock) {
        return res.status(400).json({ error: "Todos los campos son obligatorios" });
    }

    const query = "INSERT INTO aceites (nombre, tipo, stock) VALUES (?, ?, ?)";
    db.query(query, [nombre, tipo, stock], (err, result) => {
        if (err) {
            console.error("Error insertando aceite:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json({ message: "Aceite agregado correctamente", id: result.insertId });
    });
});

// 📌 Endpoint para registrar entrada de aceite y actualizar el stock
app.post("/entradas", (req, res) => {
    const { aceite_id, cantidad, costo, fecha } = req.body;

    if (!aceite_id || !cantidad || !costo || !fecha) {
        return res.status(400).json({ error: "Todos los campos son obligatorios" });
    }

    // Iniciar la transacción
    db.beginTransaction((err) => {
        if (err) {
            return res.status(500).json({ error: "Error en la transacción" });
        }

        // Insertar la entrada en la tabla 'entradas'
        const queryEntrada = "INSERT INTO entradas (aceite_id, cantidad, costo, fecha) VALUES (?, ?, ?, ?)";
        db.query(queryEntrada, [aceite_id, cantidad, costo, fecha], (err, result) => {
            if (err) {
                return db.rollback(() => {
                    res.status(500).json({ error: "Error registrando entrada" });
                });
            }

            // Actualizar el stock del aceite correspondiente en la tabla 'aceites'
            const queryStock = "UPDATE aceites SET stock = stock + ? WHERE id = ?";
            db.query(queryStock, [cantidad, aceite_id], (err) => {
                if (err) {
                    return db.rollback(() => {
                        res.status(500).json({ error: "Error actualizando el stock" });
                    });
                }

                // Commit de la transacción
                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ error: "Error en el commit de la transacción" });
                        });
                    }

                    // Si todo salió bien, responder con el éxito
                    res.json({ message: "Entrada registrada correctamente y stock actualizado" });
                });
            });
        });
    });
});

// 📌 Endpoint para registrar salida de aceite y actualizar el stock
app.post("/salidas", (req, res) => {

    const { aceite_id, cantidad, maquina, fecha } = req.body;


    if (!aceite_id || !cantidad || !maquina) {
        return res.status(400).json({ error: "Todos los campos son obligatorios" });
    }

    // Verificar si la cantidad solicitada es mayor al stock disponible
    db.query("SELECT stock FROM aceites WHERE id = ?", [aceite_id], (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Error al verificar stock" });
        }

        if (results.length === 0) {
            return res.status(404).json({ error: "Aceite no encontrado" });
        }

        const stockActual = results[0].stock;
        if (cantidad > stockActual) {
            return res.status(400).json({ error: "No hay suficiente stock para la salida" });
        }

        // Iniciar la transacción
        db.beginTransaction((err) => {
            if (err) {
                return res.status(500).json({ error: "Error en la transacción" });
            }

            // Insertar la salida con el nuevo campo 'maquina'
            const querySalida = "INSERT INTO salidas (aceite_id, cantidad, fecha, maquina) VALUES (?, ?, ?, ?)";
            db.query(querySalida, [aceite_id, cantidad, fecha, maquina], (err, result) => {
                if (err) {
                    return db.rollback(() => {
                        res.status(500).json({ error: "Error registrando salida" });
                    });
                }

                // Actualizar el stock del aceite correspondiente en la tabla 'aceites'
                const queryStock = "UPDATE aceites SET stock = stock - ? WHERE id = ?";
                db.query(queryStock, [cantidad, aceite_id], (err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ error: "Error actualizando el stock" });
                        });
                    }

                    // Commit de la transacción
                    db.commit((err) => {
                        if (err) {
                            return db.rollback(() => {
                                res.status(500).json({ error: "Error en el commit de la transacción" });
                            });
                        }

                        // Si todo salió bien, responder con el éxito
                        res.json({ message: "Salida registrada correctamente y stock actualizado" });
                    });
                });
            });
        });
    });
});


// 📌 Endpoint para obtener las salidas del día actual
app.get("/salidas", (req, res) => {
    const query = `
        SELECT 
            salidas.id, 
            DATE_FORMAT(salidas.fecha, '%Y-%m-%d %H:%i:%s') AS fecha, 
            aceites.nombre AS aceite_nombre, 
            salidas.cantidad,
            salidas.maquina  
        FROM salidas
        JOIN aceites ON salidas.aceite_id = aceites.id
        WHERE DATE(salidas.fecha) = CURDATE()  -- 🔹 Solo el día actual
        ORDER BY salidas.fecha DESC;
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error("Error obteniendo el historial de salidas:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json(results);
    });
});


// 📌 Endpoint para crear un nuevo usuario
app.post("/usuarios", (req, res) => {
    const { usuario, password, rol } = req.body;

    if (!usuario || !password || !rol) {
        return res.status(400).json({ error: "Todos los campos son obligatorios" });
    }

    // Insertar el nuevo usuario en la base de datos
    const query = "INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)";
    db.query(query, [usuario, password, rol], (err, result) => {
        if (err) {
            console.error("Error al agregar usuario:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json({ message: "Usuario creado exitosamente", id: result.insertId });
    });
});

// 📌 Endpoint para obtener la lista de usuarios
app.get("/usuarios", (req, res) => {
    db.query("SELECT id, usuario, rol FROM usuarios", (err, results) => {
        if (err) {
            console.error("Error obteniendo usuarios:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json(results);
    });
});
// 📌 Endpoint para obtener maquinas
app.get("/maquinas", (req, res) => {
    db.query("SELECT * FROM maquinas", (err, results) => {
        if (err) {
            console.error("Error obteniendo máquinas:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json(results);
    });
});
// 📌 Endpoint para registrar maquinas
app.post("/maquinas", (req, res) => {
    const { nombre, numero_maquina } = req.body;

    if (!nombre || !numero_maquina) {
        return res.status(400).json({ error: "Todos los campos son obligatorios" });
    }

    const query = "INSERT INTO maquinas (nombre, numero_maquina) VALUES (?, ?)";
    db.query(query, [nombre, numero_maquina], (err, result) => {
        if (err) {
            console.error("Error insertando máquina:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }
        res.json({ message: "Máquina agregada correctamente", id: result.insertId });
    });
});


app.get("/grafico-consumo", (req, res) => {
    let { fechaInicio, fechaFin, aceite, maquina, modo } = req.query;
    let params = [];
    let query = "";

    if (modo === "aceite") {
        query = `
            SELECT a.tipo AS tipo_aceite, SUM(s.cantidad) AS total_consumo
            FROM salidas s
            JOIN aceites a ON s.aceite_id = a.id
            WHERE 1=1
        `;
        if (fechaInicio) {
            query += " AND s.fecha >= ?";
            params.push(fechaInicio);
        }
        if (fechaFin) {
            query += " AND s.fecha <= ?";
            params.push(fechaFin);
        }
        if (aceite) {
            query += " AND a.tipo = ?";
            params.push(aceite);
        }
        query += " GROUP BY a.tipo";
    } else if (modo === "maquina") {
        query = `
            SELECT s.maquina, SUM(s.cantidad) AS total_consumo
            FROM salidas s
            WHERE 1=1
        `;
        if (fechaInicio) {
            query += " AND s.fecha >= ?";
            params.push(fechaInicio);
        }
        if (fechaFin) {
            query += " AND s.fecha <= ?";
            params.push(fechaFin);
        }
        if (maquina) {
            query += " AND s.maquina = ?";
            params.push(maquina);
        }
        query += " GROUP BY s.maquina";
    } else {
        return res.status(400).json({ error: "Modo no válido" });
    }

    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Error al obtener los datos" });
        }
        res.json(results);
    });
});

 // ruta para historial de consumo
app.get("/historial-consumo", (req, res) => {
    let { fechaInicio, fechaFin, aceite, maquina } = req.query;
    let params = [];
    let query = `
        SELECT s.fecha, a.tipo AS tipo_aceite, s.maquina, s.cantidad
        FROM salidas s
        JOIN aceites a ON s.aceite_id = a.id
        WHERE 1=1
    `;

    if (fechaInicio) {
        query += " AND s.fecha >= ?";
        params.push(fechaInicio);
    }
    if (fechaFin) {
        query += " AND s.fecha <= ?";
        params.push(fechaFin);
    }
    if (aceite) {
        query += " AND a.tipo = ?";
        params.push(aceite);
    }
    if (maquina) {
        query += " AND s.maquina = ?";
        params.push(maquina);
    }

    query += " ORDER BY s.fecha DESC"; // Ordenar por fecha más reciente

    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Error al obtener los datos" });
        }
        res.json(results);
    });
});
// 📌 Endpoint para obtener el historial de entradas
app.get("/historial-entradas", (req, res) => {
    let { fechaInicio, fechaFin, aceite } = req.query;
    let params = [];
    let query = `
        SELECT e.fecha, a.tipo AS tipo_aceite, e.cantidad, e.costo
        FROM entradas e
        JOIN aceites a ON e.aceite_id = a.id
        WHERE 1=1
    `;

    if (fechaInicio) {
        query += " AND e.fecha >= ?";
        params.push(fechaInicio);
    }
    if (fechaFin) {
        query += " AND e.fecha <= ?";
        params.push(fechaFin);
    }
    if (aceite) {
        query += " AND a.tipo = ?";
        params.push(aceite);
    }

    query += " ORDER BY e.fecha DESC";

    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Error al obtener los datos de entradas" });
        }
        res.json(results);
    });
});





// 📌 Servidor en puerto 3000
app.listen(3000, () => {
    console.log("Servidor backend corriendo en http://localhost:3000");
});
