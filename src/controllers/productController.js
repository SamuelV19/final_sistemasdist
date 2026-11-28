const pool = require('../db/pool');

const SELECT_PRODUCT_COLUMNS = `
  id,
  nombre,
  descripcion,
  precio,
  cantidad,
  categoria,
  created_at,
  updated_at
`;

function formatProduct(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    precio: Number(row.precio),
    cantidad: row.cantidad,
    categoria: row.categoria,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function validateProductPayload(body) {
  const errors = [];
  const nombre = typeof body?.nombre === 'string' ? body.nombre.trim() : '';
  const descripcion = typeof body?.descripcion === 'string' ? body.descripcion.trim() : '';
  const categoria = typeof body?.categoria === 'string' ? body.categoria.trim() : '';
  const precio = Number(body?.precio);
  const cantidad = Number(body?.cantidad);

  if (!nombre) {
    errors.push('El campo "nombre" es obligatorio.');
  } else if (nombre.length > 150) {
    errors.push('El campo "nombre" no debe exceder 150 caracteres.');
  }

  if (!categoria) {
    errors.push('El campo "categoria" es obligatorio.');
  } else if (categoria.length > 100) {
    errors.push('El campo "categoria" no debe exceder 100 caracteres.');
  }

  if (!Number.isFinite(precio) || precio < 0) {
    errors.push('El campo "precio" debe ser un número mayor o igual a 0.');
  }

  if (!Number.isInteger(cantidad) || cantidad < 0) {
    errors.push('El campo "cantidad" debe ser un número entero mayor o igual a 0.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      nombre,
      descripcion,
      precio: Number(precio.toFixed(2)),
      cantidad,
      categoria
    }
  };
}

async function listProducts(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT ${SELECT_PRODUCT_COLUMNS} FROM products ORDER BY id DESC`
    );
    res.json(result.rows.map(formatProduct));
  } catch (error) {
    next(error);
  }
}

async function getProductById(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido.' });
    }

    const result = await pool.query(
      `SELECT ${SELECT_PRODUCT_COLUMNS} FROM products WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    return res.json(formatProduct(result.rows[0]));
  } catch (error) {
    return next(error);
  }
}

async function createProduct(req, res, next) {
  try {
    const validation = validateProductPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.errors.join(' ') });
    }

    const { nombre, descripcion, precio, cantidad, categoria } = validation.data;
    const result = await pool.query(
      `INSERT INTO products (nombre, descripcion, precio, cantidad, categoria)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${SELECT_PRODUCT_COLUMNS}`,
      [nombre, descripcion, precio, cantidad, categoria]
    );

    return res.status(201).json(formatProduct(result.rows[0]));
  } catch (error) {
    return next(error);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido.' });
    }

    const validation = validateProductPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.errors.join(' ') });
    }

    const { nombre, descripcion, precio, cantidad, categoria } = validation.data;
    const result = await pool.query(
      `UPDATE products
       SET nombre = $1,
           descripcion = $2,
           precio = $3,
           cantidad = $4,
           categoria = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING ${SELECT_PRODUCT_COLUMNS}`,
      [nombre, descripcion, precio, cantidad, categoria, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    return res.json(formatProduct(result.rows[0]));
  } catch (error) {
    return next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido.' });
    }

    const result = await pool.query(
      'DELETE FROM products WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    return res.json({
      message: 'Producto eliminado correctamente.',
      id: result.rows[0].id
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};
