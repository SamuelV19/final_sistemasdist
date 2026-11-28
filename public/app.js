const API_URL = '/api/products';

const state = {
  products: [],
  editingId: null
};

const elements = {
  healthBadge: document.getElementById('healthBadge'),
  healthText: document.getElementById('healthText'),
  form: document.getElementById('productForm'),
  formTitle: document.getElementById('formTitle'),
  productId: document.getElementById('productId'),
  nombre: document.getElementById('nombre'),
  categoria: document.getElementById('categoria'),
  precio: document.getElementById('precio'),
  cantidad: document.getElementById('cantidad'),
  descripcion: document.getElementById('descripcion'),
  submitBtn: document.getElementById('submitBtn'),
  cancelEditBtn: document.getElementById('cancelEditBtn'),
  formFeedback: document.getElementById('formFeedback'),
  listFeedback: document.getElementById('listFeedback'),
  productCount: document.getElementById('productCount'),
  searchInput: document.getElementById('searchInput'),
  refreshBtn: document.getElementById('refreshBtn'),
  tableBody: document.getElementById('productsTableBody'),
  detailModal: document.getElementById('detailModal'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  modalCloseFooterBtn: document.getElementById('modalCloseFooterBtn'),
  detailId: document.getElementById('detailId'),
  detailNombre: document.getElementById('detailNombre'),
  detailCategoria: document.getElementById('detailCategoria'),
  detailPrecio: document.getElementById('detailPrecio'),
  detailCantidad: document.getElementById('detailCantidad'),
  detailDescripcion: document.getElementById('detailDescripcion'),
  detailUpdatedAt: document.getElementById('detailUpdatedAt')
};

function formatCurrency(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number(value));
}

function formatDate(isoString) {
  if (!isoString) return '-';
  return new Date(isoString).toLocaleString('es-CO');
}

function showFeedback(target, message, type) {
  target.textContent = message;
  target.className = `feedback ${type}`;
}

function clearFeedback(target) {
  target.textContent = '';
  target.className = 'feedback hidden';
}

async function checkHealth() {
  try {
    const response = await fetch('/health');
    if (!response.ok) throw new Error('Servicio no disponible');
    const data = await response.json();
    elements.healthBadge.className = 'health-badge health-ok';
    elements.healthText.textContent = `Servicio OK (${data.database})`;
  } catch {
    elements.healthBadge.className = 'health-badge health-error';
    elements.healthText.textContent = 'Sin conexión con el servidor';
  }
}

async function fetchProducts() {
  clearFeedback(elements.listFeedback);
  try {
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error('No se pudo cargar la lista de productos.');
    }
    state.products = await response.json();
    renderProducts();
  } catch (error) {
    showFeedback(elements.listFeedback, error.message, 'error');
    elements.tableBody.innerHTML =
      '<tr><td colspan="6" class="empty-state">Error al cargar los productos.</td></tr>';
  }
}

function getFilteredProducts() {
  const query = elements.searchInput.value.trim().toLowerCase();
  if (!query) return state.products;

  return state.products.filter(
    (product) =>
      product.nombre.toLowerCase().includes(query) ||
      product.categoria.toLowerCase().includes(query)
  );
}

function renderProducts() {
  const products = getFilteredProducts();
  const total = state.products.length;
  elements.productCount.textContent =
    total === 1 ? '1 producto registrado' : `${total} productos registrados`;

  elements.tableBody.innerHTML = '';

  if (products.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6;
    cell.className = 'empty-state';
    cell.textContent =
      total === 0
        ? 'No hay productos registrados todavía. Crea el primero desde el formulario.'
        : 'No se encontraron productos que coincidan con la búsqueda.';
    row.appendChild(cell);
    elements.tableBody.appendChild(row);
    return;
  }

  for (const product of products) {
    const row = document.createElement('tr');

    const idCell = document.createElement('td');
    idCell.textContent = `#${product.id}`;

    const nameCell = document.createElement('td');
    nameCell.textContent = product.nombre;

    const categoryCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'category-badge';
    badge.textContent = product.categoria;
    categoryCell.appendChild(badge);

    const priceCell = document.createElement('td');
    priceCell.textContent = formatCurrency(product.precio);

    const qtyCell = document.createElement('td');
    qtyCell.textContent = String(product.cantidad);

    const actionsCell = document.createElement('td');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'actions-cell';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'btn btn-sm btn-info';
    viewBtn.textContent = 'Ver';
    viewBtn.addEventListener('click', () => viewProduct(product.id));

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-sm btn-secondary';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', () => startEdit(product.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-sm btn-danger';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.addEventListener('click', () => deleteProduct(product));

    actionsDiv.append(viewBtn, editBtn, deleteBtn);
    actionsCell.appendChild(actionsDiv);

    row.append(idCell, nameCell, categoryCell, priceCell, qtyCell, actionsCell);
    elements.tableBody.appendChild(row);
  }
}

async function viewProduct(id) {
  try {
    const response = await fetch(`${API_URL}/${id}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'No se pudo obtener el detalle del producto.');
    }

    elements.detailId.textContent = `#${data.id}`;
    elements.detailNombre.textContent = data.nombre;
    elements.detailCategoria.textContent = data.categoria;
    elements.detailPrecio.textContent = formatCurrency(data.precio);
    elements.detailCantidad.textContent = String(data.cantidad);
    elements.detailDescripcion.textContent = data.descripcion || 'Sin descripción';
    elements.detailUpdatedAt.textContent = formatDate(data.updated_at);
    elements.detailModal.classList.remove('hidden');
  } catch (error) {
    showFeedback(elements.listFeedback, error.message, 'error');
  }
}

function closeModal() {
  elements.detailModal.classList.add('hidden');
}

async function startEdit(id) {
  clearFeedback(elements.formFeedback);
  try {
    const response = await fetch(`${API_URL}/${id}`);
    const product = await response.json();
    if (!response.ok) {
      throw new Error(product.error || 'No se pudo cargar el producto para editar.');
    }

    state.editingId = product.id;
    elements.productId.value = product.id;
    elements.nombre.value = product.nombre;
    elements.categoria.value = product.categoria;
    elements.precio.value = product.precio;
    elements.cantidad.value = product.cantidad;
    elements.descripcion.value = product.descripcion || '';

    elements.formTitle.textContent = `Editando producto #${product.id}`;
    elements.submitBtn.textContent = 'Guardar cambios';
    elements.cancelEditBtn.classList.remove('hidden');
    elements.nombre.focus();
  } catch (error) {
    showFeedback(elements.listFeedback, error.message, 'error');
  }
}

function resetForm() {
  state.editingId = null;
  elements.form.reset();
  elements.productId.value = '';
  elements.formTitle.textContent = 'Nuevo producto';
  elements.submitBtn.textContent = 'Crear producto';
  elements.cancelEditBtn.classList.add('hidden');
}

async function handleFormSubmit(event) {
  event.preventDefault();
  clearFeedback(elements.formFeedback);

  const payload = {
    nombre: elements.nombre.value.trim(),
    categoria: elements.categoria.value.trim(),
    precio: Number(elements.precio.value),
    cantidad: Number(elements.cantidad.value),
    descripcion: elements.descripcion.value.trim()
  };

  if (!payload.nombre || !payload.categoria) {
    showFeedback(elements.formFeedback, 'Nombre y categoría son obligatorios.', 'error');
    return;
  }

  if (elements.precio.value === '' || !Number.isFinite(payload.precio) || payload.precio < 0) {
    showFeedback(elements.formFeedback, 'Ingresa un precio válido mayor o igual a 0.', 'error');
    return;
  }

  if (
    elements.cantidad.value === '' ||
    !Number.isInteger(payload.cantidad) ||
    payload.cantidad < 0
  ) {
    showFeedback(
      elements.formFeedback,
      'Ingresa una cantidad entera mayor o igual a 0.',
      'error'
    );
    return;
  }

  const isEditing = state.editingId !== null;
  const endpoint = isEditing ? `${API_URL}/${state.editingId}` : API_URL;
  const method = isEditing ? 'PUT' : 'POST';

  elements.submitBtn.disabled = true;

  try {
    const response = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'No se pudo guardar el producto.');
    }

    resetForm();
    showFeedback(
      elements.formFeedback,
      isEditing ? 'Producto actualizado correctamente.' : 'Producto creado correctamente.',
      'success'
    );
    await fetchProducts();
  } catch (error) {
    showFeedback(elements.formFeedback, error.message, 'error');
  } finally {
    elements.submitBtn.disabled = false;
  }
}

async function deleteProduct(product) {
  const confirmed = window.confirm(
    `¿Seguro que deseas eliminar el producto "${product.nombre}" (ID #${product.id})?`
  );
  if (!confirmed) return;

  clearFeedback(elements.listFeedback);

  try {
    const response = await fetch(`${API_URL}/${product.id}`, { method: 'DELETE' });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'No se pudo eliminar el producto.');
    }

    if (state.editingId === product.id) {
      resetForm();
    }

    showFeedback(elements.listFeedback, data.message, 'success');
    await fetchProducts();
  } catch (error) {
    showFeedback(elements.listFeedback, error.message, 'error');
  }
}

elements.form.addEventListener('submit', handleFormSubmit);
elements.cancelEditBtn.addEventListener('click', () => {
  resetForm();
  clearFeedback(elements.formFeedback);
});
elements.searchInput.addEventListener('input', renderProducts);
elements.refreshBtn.addEventListener('click', () => {
  checkHealth();
  fetchProducts();
});
elements.closeModalBtn.addEventListener('click', closeModal);
elements.modalCloseFooterBtn.addEventListener('click', closeModal);
elements.modalBackdrop.addEventListener('click', closeModal);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.detailModal.classList.contains('hidden')) {
    closeModal();
  }
});

checkHealth();
fetchProducts();
