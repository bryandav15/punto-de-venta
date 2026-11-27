import { createProduct, getAllCategories } from '../services/api.service.js';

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
  const form = document.getElementById("addDishForm");
  const imageInput = document.getElementById("dishImage");
  const preview = document.getElementById("previewImage");
  const categorySelect = document.getElementById("dishCategory");
  const submitBtn = form.querySelector('.submit-btn');

  try {
    const categories = await getAllCategories();
    categorySelect.innerHTML = '<option value="">Seleccionar categoría</option>';
    categories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat.id;
      option.textContent = cat.name;
      categorySelect.appendChild(option);
    });
  } catch (error) {
    showToast('Error al cargar categorías: ' + error.message, 'error');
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

    const imageFile = imageInput.files[0];
    if (!imageFile) {
      showToast('Por favor selecciona una imagen para el platillo', 'error');
      return;
    }

    submitBtn.disabled = true;
    showLoading();

    const formData = new FormData();
    formData.append('id_category', categorySelect.value);
    formData.append('name', document.getElementById("dishName").value);
    formData.append('description', document.getElementById("dishDescription").value);
    formData.append('price', document.getElementById("dishPrice").value);
    formData.append('image', imageFile);
    formData.append('is_available', 1);

    try {
      await createProduct(formData);
      hideLoading();
      form.reset();
      preview.style.display = "none";
      sessionStorage.setItem('dashboardToast', JSON.stringify({ message: 'Platillo agregado correctamente', type: 'success' }));
      navigateTo(ROUTES.admin.dashboard);
    } catch (error) {
      hideLoading();
      submitBtn.disabled = false;
      showToast('Error al agregar el platillo: ' + error.message, 'error');
    }
  });
});
