const express = require("express"); 
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();
const Joi = require("joi");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");


// Validation schema for a customer
const customerSchema = Joi.object({
  firstname: Joi.string().min(1).max(100).required(),
  lastname: Joi.string().min(1).max(100).required(),
  email: Joi.string().email().max(150).required()
});


const app = express();
app.use(cors());
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Customer Management API",
      version: "1.0.0",
      description: "API for managing customers",
    },
    servers: [
      {
        url: "http://localhost:5000",
      },
    ],
  },
  apis: [__dirname + "/index.js"],   // <-- THIS fixes it
};

const swaggerSpecs = swaggerJsdoc(swaggerOptions);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpecs));

const pool = new Pool({    
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
});
console.log(process.env.DB_HOST);
console.log(process.env.DB_USER);
console.log(process.env.DB_PASSWORD);
console.log(process.env.DB_NAME);


pool.connect()
  .then(() => console.log("Connected to the database"))
  .catch((err) => console.error("Database connection error:", err.stack));

app.get("/", (req, res) => {
  res.send("API is running 🚀");
});

/**
 * @swagger
 * /customers:
 *   post:
 *     summary: Create a new customer
 *     tags: [Customers]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - firstname
 *               - lastname
 *               - email
 *             properties:
 *               firstname:
 *                 type: string
 *               lastname:
 *                 type: string
 *               email:
 *                 type: string
 *     responses:
 *       201:
 *         description: Customer created
 *       400:
 *         description: Validation error
 */


app.post("/customers", async (req, res) => {
  const { firstname, lastname, email } = req.body;

  // Validate input
  const { error } = customerSchema.validate({ firstname, lastname, email });
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  try {
    // Check if email already exists
    const emailCheck = await pool.query("SELECT * FROM customers WHERE email = $1", [email]);
    if (emailCheck.rows.length > 0) {
      return res.status(400).json({ success: false, error: "Email already exists" });
    }

    // Insert customer
    const result = await pool.query(
      "INSERT INTO customers (firstname, lastname, email) VALUES ($1, $2, $3) RETURNING *",
      [firstname, lastname, email]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("Error inserting customer:", err.message);
    res.status(500).json({ success: false, error: "Failed to create customer" });
  }
});

/**
 * @swagger
 * /customers:
 *   get:
 *     summary: Get all customers
 *     tags: [Customers]
 *     responses:
 *       200:
 *         description: List of customers
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                   firstname:
 *                     type: string
 *                   lastname:
 *                     type: string
 *                   email:
 *                     type: string
 */


app.get("/customers", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM customers ORDER BY id ASC");
    res.status(200).json({ success: true, data: result.rows });
  } catch (err) {
    console.error("Error fetching customers:", err.message);
    res.status(500).json({ success: false, error: "Failed to fetch customers" });
  }
});

/**
 * @swagger
 * /customers/{id}:
 *   get:
 *     summary: Get a customer by ID
 *     tags: [Customers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Customer found
 *       404:
 *         description: Customer not found
 */


app.get("/customers/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query("SELECT * FROM customers WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Customer not found" });
    }
    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, error: "Failed to fetch customer" });
  }
});
app.put("/customers/:id", async (req, res) => {
  const { id } = req.params;
  const { firstname, lastname, email } = req.body;

  // Validate
  const { error } = customerSchema.validate({ firstname, lastname, email });
  if (error) return res.status(400).json({ success: false, error: error.details[0].message });

  try {
    const result = await pool.query(
      "UPDATE customers SET firstname = $1, lastname = $2, email = $3 WHERE id = $4 RETURNING *",
      [firstname, lastname, email, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Customer not found" });
    }

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, error: "Failed to update customer" });
  }
});

/**
 * @swagger
 * /customers/{id}:
 *   delete:
 *     summary: Delete a customer by ID
 *     tags: [Customers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Customer ID
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Customer deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     firstname:
 *                       type: string
 *                     lastname:
 *                       type: string
 *                     email:
 *                       type: string
 *       404:
 *         description: Customer not found
 *       500:
 *         description: Server error
 */


// DELETE customer by ID
app.delete("/customers/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query("DELETE FROM customers WHERE id = $1 RETURNING *", [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Customer not found" });
    }

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, error: "Failed to delete customer" });
  }
});

app.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});
