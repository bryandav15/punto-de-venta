import { getProductById, updateProduct, getAllCategories } from '../services/api.service.js';

function showLoading()  { document.getElementById('loadingOverlay').classList.add('active'); }
function hideLoading()  { document.getElementById('loadingOverlay').classList.remove('active'); }

function showToast(message, type = 'success') {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.animation = 'slideInRight 0.3s ease-in reverse'; setTimeout(() => toast.remove(), 300); }, 2000);
}

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("editDishForm");
  const imageInput = document.getElementById("dishImage");
  const preview = document.getElementById("previewImage");
  const categorySelect = document.getElementById("dishCategory");
  const submitBtn = form.querySelector('.submit-btn');

  const productId = sessionStorage.getItem('editing_product_id');
  if (!productId) {
    showToast('No se especificó un producto para editar', 'error');
    setTimeout(() => navigateTo(ROUTES.admin.dashboard), 1500);
    return;
  }

  let currentProduct = null;

  try {
    const categories = await getAllCategories();
    categorySelect.innerHTML = '<option value="">Seleccionar categoría</option>';
    categories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat.id;
      option.textContent = cat.name;
      categorySelect.appendChild(option);
    });

    currentProduct = await getProductById(productId);

    document.getElementById("dishName").value = currentProduct.name;
    document.getElementById("dishDescription").value = currentProduct.description || '';
    document.getElementById("dishPrice").value = currentProduct.price;

    const categoryOption = Array.from(categorySelect.options).find(opt => opt.textContent === currentProduct.category);
    if (categoryOption) categorySelect.value = categoryOption.value;

    if (currentProduct.image) { preview.src = currentProduct.image; preview.style.display = "block"; }

  } catch (error) {
    showToast('Error al cargar el producto: ' + error.message, 'error');
    setTimeout(() => navigateTo(ROUTES.admin.dashboard), 1500);
  }

  imageInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => { preview.src = reader.result; preview.style.display = "block"; };
      reader.readAsDataURL(file);
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    submitBtn.disabled = true;
    showLoading();

    const formData = new FormData();
    formData.append('id', productId);
    formData.append('id_category', categorySelect.value);
    formData.append('name', document.getElementById("dishName").value);
    formData.append('description', document.getElementById("dishDescription").value);
    formData.append('price', document.getElementById("dishPrice").value);

    const imageFile = imageInput.files[0];
    if (imageFile) {
      formData.append('image', imageFile);
    } else {
      formData.append('image', currentProduct.image);
    }

    try {
      await updateProduct(productId, formData);
      hideLoading();
      sessionStorage.setItem('dashboardToast', JSON.stringify({ message: 'Platillo actualizado correctamente', type: 'success' }));
      sessionStorage.removeItem('editing_product_id');
      navigateTo(ROUTES.admin.dashboard);
    } catch (error) {
      hideLoading();
      submitBtn.disabled = false;
      showToast('Error al actualizar el platillo: ' + error.message, 'error');
    }
  });
});
