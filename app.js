// Keep the shop data in the browser so it is still there after a refresh.

function loadData(key, startingData) {
  const savedData = localStorage.getItem(key);

  if (savedData === null) {
    return startingData;
  }

  return JSON.parse(savedData);
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// menu items

const startingProducts = [
  { id: 1, name: "Zinger Burger", category: "Burgers", price: 1250, image: "assets/zinger-burger.webp" },
  { id: 2, name: "Mexican Burger", category: "Burgers", price: 1350, image: "assets/mexican-burger.webp" },
  { id: 3, name: "Hawaiian Burger", category: "Burgers", price: 1300, image: "assets/hawaiian-burger.webp" },
  { id: 4, name: "Mushroom Swiss Burger", category: "Burgers", price: 1450, image: "assets/mushroom-swiss-burger.webp" },
  { id: 5, name: "Fish Fillet Burger", category: "Burgers", price: 1150, image: "assets/fish-fillet-burger.webp" },
  { id: 6, name: "Spicy Peri Peri Burger", category: "Burgers", price: 1250, image: "assets/spicy-peri-peri-burger.webp" },
  { id: 7, name: "Cajun Fries", category: "Fries", price: 650, image: "assets/cajun-fries.webp" },
  { id: 8, name: "Sweet Potato Fries", category: "Fries", price: 750, image: "assets/sweet-potato-fries.webp" },
  { id: 9, name: "Waffle Fries", category: "Fries", price: 800, image: "assets/waffle-fries.webp" },
  { id: 10, name: "Truffle Fries", category: "Fries", price: 950, image: "assets/truffle-fries.webp" },
  { id: 11, name: "Chili Cheese Fries", category: "Fries", price: 900, image: "assets/chili-cheese-fries.webp" },
  { id: 12, name: "Steak Cut Fries", category: "Fries", price: 700, image: "assets/steak-cut-fries.webp" },
  { id: 13, name: "Virgin Pina Colada", category: "Drinks", price: 650, image: "assets/virgin-pina-colada.webp" },
  { id: 14, name: "Blueberry Smoothie", category: "Drinks", price: 750, image: "assets/blueberry-smoothie.webp" },
  { id: 15, name: "Orange Juice", category: "Drinks", price: 500, image: "assets/orange-juice.webp" },
  { id: 16, name: "Lemon Iced Tea", category: "Drinks", price: 450, image: "assets/lemon-iced-tea.webp" },
  { id: 17, name: "Strawberry Mojito", category: "Drinks", price: 600, image: "assets/strawberry-mojito.webp" },
  { id: 18, name: "Oreo Milkshake", category: "Drinks", price: 850, image: "assets/oreo-milkshake.webp" },
  { id: 19, name: "Passion Fruit Mojito", category: "Drinks", price: 600, image: "assets/passion-fruit-mojito.webp" }
];

// Give each menu item a different starting quantity.

const startingStock = [4, 8, 6, 4, 3, 2];
startingProducts.forEach(function (product, index) {
  product.stock = startingStock[index % startingStock.length];
});

let products = loadData("grillmaster-products", startingProducts);

// Add photos and starting stock to products saved by an older version.

products.forEach(function (product) {
  if (!product.image) {
    const startingProduct = startingProducts.find(function (item) {
      return item.id === product.id;
    });
    if (startingProduct) product.image = startingProduct.image;
  }
  if (product.stock === undefined) {
    const startingProduct = startingProducts.find(function (item) {
      return item.id === product.id;
    });
    product.stock = startingProduct ? startingProduct.stock : 0;
  }
  if (product.sold === undefined) product.sold = 0;
  delete product.startingStock;
});
saveData("grillmaster-products", products);

let customers = loadData("grillmaster-customers", []);
let orders = loadData("grillmaster-orders", []);

// Add phone numbers to orders saved before this update.

orders.forEach(function (order) {
  if (!order.customerPhone && order.customerId !== "walk-in") {
    const customer = customers.find(function (item) {
      return String(item.id) === String(order.customerId);
    });
    if (customer) order.customerPhone = customer.phone;
  }
});

// Count orders placed before stock tracking started.
orders.forEach(function (order) {
  if (!order.stockCounted) {
    order.items.forEach(function (item) {
      const product = products.find(function (menuItem) {
        return menuItem.id === item.id;
      });
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        product.sold = product.sold + item.quantity;
      }
    });
    order.stockCounted = true;
  }
});
saveData("grillmaster-products", products);
saveData("grillmaster-orders", orders);

let users = loadData("grillmaster-users", [
  { username: "admin", password: "1234" }
]);

let cart = [];
let selectedCustomerId = "walk-in";
let currentCategory = "All";
let editingProductId = null;
let editingCustomerId = null;
let editingOrderId = null;
let confirmAction = null;
let currentUser = null;
let isAdmin = false;

// Find the parts of the page that JavaScript needs to update.

const loginScreen = document.getElementById("login-screen");
const app = document.getElementById("app");
const signinForm = document.getElementById("signin-form");
const signupForm = document.getElementById("signup-form");
const menuGrid = document.getElementById("menu-grid");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

function money(amount) {
  return "LKR " + Number(amount).toFixed(2);
}

function safeText(text) {
  return String(text).replace(/[&<>"']/g, function (letter) {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return characters[letter];
  });
}

function phoneDigits(phone) {
  let digits = String(phone).replace(/\D/g, "");
  if (digits.indexOf("94") === 0 && digits.length === 11) {
    digits = "0" + digits.slice(2);
  }
  return digits;
}

// Accept Sri Lankan mobile numbers in 07XXXXXXXX or +947XXXXXXXX format.
function isValidSriLankanPhone(phone) {
  const digits = phoneDigits(phone);
  return /^07\d{8}$/.test(digits);
}

function showCustomerMessage(message, isError) {
  const label = document.getElementById("customer-lookup-message");
  label.textContent = message;
  label.classList.toggle("lookup-error", Boolean(isError));
}

function useWalkInCustomer() {
  selectedCustomerId = "walk-in";
  document.getElementById("customer-phone-lookup").value = "";
  document.getElementById("quick-customer-name").value = "";
  document.getElementById("new-customer-fields").classList.add("hidden");
  document.getElementById("use-walk-in").classList.add("hidden");
  showCustomerMessage("Walk-in customer", false);
}

document.getElementById("find-customer").addEventListener("click", function () {
  const phone = document.getElementById("customer-phone-lookup").value.trim();
  const digits = phoneDigits(phone);

  if (!digits) {
    showCustomerMessage("Enter a phone number to search.", true);
    return;
  }

  if (!isValidSriLankanPhone(phone)) {
    showCustomerMessage("Enter a valid Sri Lankan mobile number, e.g. 0712345678.", true);
    return;
  }
  
  const customer = customers.find(function (item) {
    return phoneDigits(item.phone) === digits;
  });

  if (customer) {
    selectedCustomerId = customer.id;
    document.getElementById("new-customer-fields").classList.add("hidden");
    document.getElementById("use-walk-in").classList.remove("hidden");
    showCustomerMessage("Customer found: " + customer.name + " · " + customer.phone, false);
  } else {
    selectedCustomerId = "walk-in";
    document.getElementById("new-customer-fields").classList.remove("hidden");
    document.getElementById("use-walk-in").classList.remove("hidden");
    document.getElementById("quick-customer-name").focus();
    showCustomerMessage("No customer found. Enter their name to add them.", false);
  }
});

document.getElementById("add-customer-to-order").addEventListener("click", function () {
  const name = document.getElementById("quick-customer-name").value.trim();
  const phone = document.getElementById("customer-phone-lookup").value.trim();
  const digits = phoneDigits(phone);

  if (!name || !digits) {
    showCustomerMessage("Enter the customer's name and phone number.", true);
    return;
  }

  if (!isValidSriLankanPhone(phone)) {
    showCustomerMessage("Enter a valid Sri Lankan mobile number, e.g. 0712345678.", true);
    return;
  }

  const existingCustomer = customers.find(function (item) {
    return phoneDigits(item.phone) === digits;
  });

  if (existingCustomer) {
    selectedCustomerId = existingCustomer.id;
    document.getElementById("new-customer-fields").classList.add("hidden");
    document.getElementById("use-walk-in").classList.remove("hidden");
    showCustomerMessage("Customer found: " + existingCustomer.name + " · " + existingCustomer.phone, false);
    return;
  }

  const customer = { id: Date.now(), name: name, phone: phone };
  customers.push(customer);
  saveData("grillmaster-customers", customers);
  selectedCustomerId = customer.id;
  document.getElementById("new-customer-fields").classList.add("hidden");
  document.getElementById("use-walk-in").classList.remove("hidden");
  showCustomerMessage("Added to this order: " + customer.name + " · " + customer.phone, false);
  renderCustomers();
});

document.getElementById("use-walk-in").addEventListener("click", useWalkInCustomer);

document.getElementById("customer-phone-lookup").addEventListener("input", function () {
  selectedCustomerId = "walk-in";
  document.getElementById("quick-customer-name").value = "";
  document.getElementById("new-customer-fields").classList.add("hidden");
  document.getElementById("use-walk-in").classList.add("hidden");
  document.getElementById("use-walk-in").classList.add("hidden");
  showCustomerMessage("Press Find to check this phone number.", false);
});

document.getElementById("customer-phone-lookup").addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    event.preventDefault();
    document.getElementById("find-customer").click();
  }
});

// Sign in and sign up

document.getElementById("show-signup").addEventListener("click", function () {
  signinForm.classList.add("hidden");
  signupForm.classList.remove("hidden");
  document.getElementById("login-message").textContent = "";
  document.getElementById("login-message").classList.remove("success-message");
});

document.getElementById("show-signin").addEventListener("click", function () {
  signupForm.classList.add("hidden");
  signinForm.classList.remove("hidden");
  document.getElementById("signup-message").textContent = "";
});

signupForm.addEventListener("submit", function (event) {
  event.preventDefault();

  const username = document.getElementById("signup-username").value.trim();
  const password = document.getElementById("signup-password").value;
  const message = document.getElementById("signup-message");
  const usernameExists = users.some(function (user) {
    return user.username.toLowerCase() === username.toLowerCase();
  });

  if (usernameExists) {
    message.textContent = "That username is already being used.";
    return;
  }

  users.push({ username: username, password: password, role: "admin" });
  saveData("grillmaster-users", users);
  signupForm.reset();
  document.getElementById("login-username").value = username;
  document.getElementById("login-password").value = "";
  const loginMessage = document.getElementById("login-message");
  loginMessage.textContent = "Account created. You can sign in now.";
  loginMessage.classList.add("success-message");
  signupForm.classList.add("hidden");
  signinForm.classList.remove("hidden");
});

signinForm.addEventListener("submit", function (event) {
  event.preventDefault();

  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  currentUser = users.find(function (user) {
    return user.username.toLowerCase() === username.toLowerCase() && user.password === password;
  });

  if (!currentUser) {
    const loginMessage = document.getElementById("login-message");
    loginMessage.classList.remove("success-message");
    loginMessage.textContent = "Check your username and password, then try again.";
    return;
  }

  // This website is the admin-side POS screen.

  isAdmin = true;
  document.body.classList.remove("user-mode");
  document.getElementById("login-message").textContent = "";
  document.getElementById("login-message").classList.remove("success-message");
  loginScreen.classList.add("hidden");
  app.classList.remove("hidden");
  showPage("home");
  renderAll();
});

document.getElementById("logout-button").addEventListener("click", function () {
  app.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  signinForm.reset();
  document.getElementById("login-message").textContent = "";
  currentUser = null;
  isAdmin = false;
  document.body.classList.remove("user-mode");
});

// Move between the menu, products, customers and orders pages.

function showPage(pageName) {
  document.querySelectorAll(".page").forEach(function (page) {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-button").forEach(function (button) {
    button.classList.remove("active");
  });

  document.getElementById(pageName + "-page").classList.add("active");
  document.querySelector('[data-page="' + pageName + '"]').classList.add("active");
}

document.querySelectorAll(".nav-button[data-page]").forEach(function (button) {
  button.addEventListener("click", function () {
    showPage(button.dataset.page);
  });
});

// Show the menu cards for the selected category.

function renderMenu() {
  menuGrid.innerHTML = "";
  const visibleProducts = products.filter(function (product) {
    return currentCategory === "All" || product.category === currentCategory;
  });

  if (visibleProducts.length === 0) {
    menuGrid.innerHTML = '<p class="empty-menu">There are no products in this category yet.</p>';
    return;
  }

  visibleProducts.forEach(function (product) {
    const cartItem = cart.find(function (item) {
      return item.id === product.id;
    });
    const quantityInCart = cartItem ? cartItem.quantity : 0;
    const availableStock = Math.max(0, product.stock - quantityInCart);
    let image = '<div class="food-photo-placeholder">🍔</div>';
    if (product.image) {
      image = '<img class="food-photo" src="' + safeText(product.image) + '" alt="' + safeText(product.name) + '">';
    }

    const card = document.createElement("article");
    card.className = "menu-card";
    card.innerHTML =
      '<div class="menu-image-wrap">' + image +
      '<span class="category-label">' + safeText(product.category) + '</span></div>' +
      '<h3>' + safeText(product.name) + '</h3>' +
      '<p class="stock-count ' + (availableStock <= 0 ? 'out-of-stock' : '') + '">' +
      (availableStock > 0 ? availableStock + ' available' : 'Not available') + '</p>' +
      '<div class="menu-card-bottom"><strong>' + money(product.price) + '</strong>' +
      '<button class="add-button" data-add="' + product.id + '" type="button" ' + (availableStock <= 0 ? "disabled" : "") + ' aria-label="Add ' + safeText(product.name) + ' to the cart">+</button></div>';
    menuGrid.appendChild(card);
  });
}

document.querySelectorAll(".category-button").forEach(function (button) {
  button.addEventListener("click", function () {
    document.querySelectorAll(".category-button").forEach(function (categoryButton) {
      categoryButton.classList.remove("active");
    });
    button.classList.add("active");
    currentCategory = button.dataset.category;
    renderMenu();
  });
});

menuGrid.addEventListener("click", function (event) {
  const addButton = event.target.closest("[data-add]");
  if (addButton) {
    addToCart(Number(addButton.dataset.add));
  }
});

function addToCart(productId) {
  const product = products.find(function (item) {
    return item.id === productId;
  });

  if (!product) return;

  const cartItem = cart.find(function (item) {
    return item.id === productId;
  });

  const quantityInCart = cartItem ? cartItem.quantity : 0;
  if (quantityInCart >= product.stock) {
    alert("There are no more " + product.name + " in stock.");
    return;
  }

  if (cartItem) {
    cartItem.quantity = cartItem.quantity + 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: 1
    });
  }

  renderCart();
  renderMenu();
}

function renderCart() {
  cartItems.innerHTML = "";
  let total = 0;
  let itemCount = 0;

  if (cart.length === 0) {
    cartItems.innerHTML = '<div class="empty-cart"><span>🛒</span><p>Your cart is empty.</p><small>Add something tasty from Our Menu.</small></div>';
  }

  cart.forEach(function (item) {
    const itemTotal = item.price * item.quantity;
    total = total + itemTotal;
    itemCount = itemCount + item.quantity;

    const row = document.createElement("div");
    row.className = "cart-item";
    const product = products.find(function (menuItem) {
      return menuItem.id === item.id;
    });
    const stock = product ? product.stock : item.quantity;
    row.innerHTML =
      '<div class="cart-item-main"><div><strong>' + safeText(item.name) + '</strong>' +
      '<p>' + money(item.price) + ' each</p></div>' +
      '<button class="remove-button" data-remove-cart="' + item.id + '" type="button" aria-label="Remove ' + safeText(item.name) + '">🗑</button></div>' +
      '<div class="cart-item-bottom"><div class="quantity-controls">' +
      '<button data-quantity="-1" data-id="' + item.id + '" type="button" aria-label="Reduce quantity" ' + (item.quantity === 1 ? "disabled" : "") + '>−</button>' +
      '<span>' + item.quantity + '</span>' +
      '<button data-quantity="1" data-id="' + item.id + '" type="button" aria-label="Increase quantity" ' + (item.quantity >= stock ? "disabled" : "") + '>+</button>' +
      '</div><strong>' + money(itemTotal) + '</strong></div>';
    cartItems.appendChild(row);
  });

  cartTotal.textContent = money(total);
  document.getElementById("cart-count").textContent = itemCount;
}

cartItems.addEventListener("click", function (event) {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove-cart]");

  if (quantityButton) {
    const item = cart.find(function (cartItem) {
      return cartItem.id === Number(quantityButton.dataset.id);
    });
    if (item) {
      item.quantity = item.quantity + Number(quantityButton.dataset.quantity);
      renderCart();
      renderMenu();
    }
  }

  if (removeButton) {
    const item = cart.find(function (cartItem) {
      return cartItem.id === Number(removeButton.dataset.removeCart);
    });
    if (item) {
      askBeforeRemove("Remove Item", "Remove " + item.name + " from this order?", function () {
        cart = cart.filter(function (cartItem) {
          return cartItem.id !== item.id;
        });
        renderCart();
        renderMenu();
      });
    }
  }
});

document.getElementById("clear-cart").addEventListener("click", function () {
  cart = [];
  renderCart();
  renderMenu();
});

// Give each order a number that goes up during the day.

function nextOrderNumber(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const dateText = year + month + day;
  const prefix = "ORD-" + dateText + "-";
  const storageKey = "grillmaster-order-count-" + dateText;
  let count = Number(localStorage.getItem(storageKey) || 0);

  if (count === 0) {
    orders.forEach(function (order) {
      if (order.orderNumber && order.orderNumber.indexOf(prefix) === 0) {
        const savedCount = Number(order.orderNumber.slice(prefix.length));
        count = Math.max(count, savedCount);
      } else if (!order.orderNumber && Number(order.id)) {
        const oldDate = new Date(Number(order.id));
        if (oldDate.toDateString() === date.toDateString()) count = count + 1;
      }
    });
  }

  count = count + 1;
  localStorage.setItem(storageKey, count);
  return prefix + String(count).padStart(3, "0");
}

// Create an order from the items in the cart.
document.getElementById("place-order").addEventListener("click", function () {
  if (cart.length === 0) {
    alert("Add an item to the cart before placing an order.");
    return;
  }

  for (let i = 0; i < cart.length; i++) {
    const product = products.find(function (item) {
      return item.id === cart[i].id;
    });
    if (!product || cart[i].quantity > product.stock) {
      alert("There is not enough stock for " + cart[i].name + ". Please check the cart.");
      return;
    }
  }

  const customerId = selectedCustomerId;
  const customer = customers.find(function (item) {
    return String(item.id) === String(customerId);
  });
  const total = cart.reduce(function (sum, item) {
    return sum + item.price * item.quantity;
  }, 0);
  const orderDate = new Date();
  const orderNumber = nextOrderNumber(orderDate);

  cart.forEach(function (item) {
    const product = products.find(function (menuItem) {
      return menuItem.id === item.id;
    });
    product.stock = product.stock - item.quantity;
    product.sold = product.sold + item.quantity;
  });
  saveData("grillmaster-products", products);

  orders.unshift({
    id: Date.now(),
    orderNumber: orderNumber,
    customerId: customer ? customer.id : "walk-in",
    customerName: customer ? customer.name : "Walk-in Customer",
    customerPhone: customer ? customer.phone : "",
    items: cart.map(function (item) {
      return { ...item };
    }),
    total: total,
    date: orderDate.toLocaleString(),
    stockCounted: true
  });

  saveData("grillmaster-orders", orders);
  cart = [];
  useWalkInCustomer();
  renderCart();
  renderMenu();
  renderProducts();
  renderOrders();
  alert("Order placed. Total: " + money(total));
});

// Fill a customer list used when making or editing an order.

function fillCustomerSelect(select, selectedId) {
  select.innerHTML = '<option value="walk-in">Walk-in Customer</option>';

  customers.forEach(function (customer) {
    const option = document.createElement("option");
    option.value = customer.id;
    option.textContent = customer.name + " (" + customer.phone + ")";
    select.appendChild(option);
  });

  select.value = String(selectedId || "walk-in");
  if (select.value === "") {
    select.value = "walk-in";
  }
}

// Add a product or save changes to a product.

document.getElementById("product-form").addEventListener("submit", function (event) {
  event.preventDefault();
  if (!isAdmin) return;

  const name = document.getElementById("product-name").value.trim();
  const category = document.getElementById("product-category").value;
  const image = document.getElementById("product-image").value;
  const price = Number(document.getElementById("product-price").value);
  const stock = Number(document.getElementById("product-stock").value);

  if (!name || price <= 0 || stock < 0) return;

  if (editingProductId === null) {
    products.push({ id: Date.now(), name: name, category: category, price: price, image: image, stock: stock, sold: 0 });
  } else {
    const product = products.find(function (item) {
      return item.id === editingProductId;
    });
    product.name = name;
    product.category = category;
    product.image = image;
    product.price = price;
    product.stock = stock;
    editingProductId = null;
  }

  saveData("grillmaster-products", products);
  this.reset();
  document.getElementById("product-form-title").textContent = "Add a product";
  document.getElementById("product-save").textContent = "Add Product";
  document.getElementById("product-cancel").classList.add("hidden");
  renderProducts();
  renderMenu();
});

document.getElementById("product-cancel").addEventListener("click", function () {
  editingProductId = null;
  document.getElementById("product-form").reset();
  document.getElementById("product-form-title").textContent = "Add a product";
  document.getElementById("product-save").textContent = "Add Product";
  this.classList.add("hidden");
});

document.getElementById("products-table").addEventListener("click", function (event) {
  if (!isAdmin) return;
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const productId = Number(button.dataset.id);
  const product = products.find(function (item) {
    return item.id === productId;
  });

  if (button.dataset.action === "edit") {
    editingProductId = product.id;
    document.getElementById("product-name").value = product.name;
    document.getElementById("product-category").value = product.category;
    document.getElementById("product-image").value = product.image || "";
    document.getElementById("product-price").value = product.price;
    document.getElementById("product-stock").value = product.stock;
    document.getElementById("product-form-title").textContent = "Edit product";
    document.getElementById("product-save").textContent = "Save Changes";
    document.getElementById("product-cancel").classList.remove("hidden");
    document.getElementById("product-name").focus();
  }

  if (button.dataset.action === "delete") {
    askBeforeRemove("Remove Product", "Remove " + product.name + " from the menu?", function () {
      products = products.filter(function (item) {
        return item.id !== productId;
      });
      saveData("grillmaster-products", products);
      renderProducts();
      renderMenu();
    });
  }
});

function renderProducts() {
  const table = document.getElementById("products-table");
  table.innerHTML = "";
  document.getElementById("product-count").textContent = products.length + " items";

  products.forEach(function (product) {
    const row = document.createElement("tr");
    row.innerHTML =
      '<td><strong>' + safeText(product.name) + '</strong></td>' +
      '<td><span class="table-category">' + safeText(product.category) + '</span></td>' +
      '<td>' + money(product.price) + '</td>' +
      '<td>' + (product.stock > 0 ? product.stock + ' available' : 'Not available') + '</td>' +
      '<td>' + product.sold + ' sold</td>' +
      '<td><div class="row-actions"><button class="small-button" data-action="edit" data-id="' + product.id + '" type="button">Edit</button>' +
      '<button class="small-button delete-small" data-action="delete" data-id="' + product.id + '" type="button">Delete</button></div></td>';
    table.appendChild(row);
  });
}

// Add a customer or save changes to a customer.

document.getElementById("customer-form").addEventListener("submit", function (event) {
  event.preventDefault();
  if (!isAdmin) return;

  const name = document.getElementById("customer-name").value.trim();
  const phone = document.getElementById("customer-phone").value.trim();
  if (!name || !phone) return;

  if (!isValidSriLankanPhone(phone)) {
    alert("Enter a valid Sri Lankan mobile number, e.g. 0712345678.");
    return;
  }

  const duplicate = customers.find(function (item) {
    return phoneDigits(item.phone) === phoneDigits(phone) && item.id !== editingCustomerId;
  });
  if (duplicate) {
    alert("That phone number is already saved for " + duplicate.name + ".");
    return;
  }
 
  if (editingCustomerId === null) {
    customers.push({ id: Date.now(), name: name, phone: phone });
  } else {
    const customer = customers.find(function (item) {
      return item.id === editingCustomerId;
    });
    customer.name = name;
    customer.phone = phone;
    orders.forEach(function (order) {
      if (String(order.customerId) === String(customer.id)) {
        order.customerName = customer.name;
        order.customerPhone = customer.phone;
      }
    });
    saveData("grillmaster-orders", orders);
    editingCustomerId = null;
  }

  saveData("grillmaster-customers", customers);
  this.reset();
  document.getElementById("customer-form-title").textContent = "Add a customer";
  document.getElementById("customer-save").textContent = "Add Customer";
  document.getElementById("customer-cancel").classList.add("hidden");
  renderCustomers();
  renderOrders();
});

document.getElementById("customer-cancel").addEventListener("click", function () {
  editingCustomerId = null;
  document.getElementById("customer-form").reset();
  document.getElementById("customer-form-title").textContent = "Add a customer";
  document.getElementById("customer-save").textContent = "Add Customer";
  this.classList.add("hidden");
});

document.getElementById("customers-table").addEventListener("click", function (event) {
  if (!isAdmin) return;
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const customerId = Number(button.dataset.id);
  const customer = customers.find(function (item) {
    return item.id === customerId;
  });

  if (button.dataset.action === "edit") {
    editingCustomerId = customer.id;
    document.getElementById("customer-name").value = customer.name;
    document.getElementById("customer-phone").value = customer.phone;
    document.getElementById("customer-form-title").textContent = "Edit customer";
    document.getElementById("customer-save").textContent = "Save Changes";
    document.getElementById("customer-cancel").classList.remove("hidden");
    document.getElementById("customer-name").focus();
  }

  if (button.dataset.action === "history") {
    showPage("orders");
    document.getElementById("order-search").value = customer.phone;
    renderOrders();
  }

  if (button.dataset.action === "delete") {
    askBeforeRemove("Remove Customer", "Remove " + customer.name + " from the customer list?", function () {
      customers = customers.filter(function (item) {
        return item.id !== customerId;
      });
      saveData("grillmaster-customers", customers);
      renderCustomers();
    });
  }
});

function renderCustomers() {
  const table = document.getElementById("customers-table");
  table.innerHTML = "";
  document.getElementById("customer-count").textContent = customers.length + " customers";

  customers.forEach(function (customer) {
    const row = document.createElement("tr");
    row.innerHTML =
      '<td><strong>' + safeText(customer.name) + '</strong></td>' +
      '<td>' + safeText(customer.phone) + '</td>' +
      '<td><button class="small-button" data-action="history" data-id="' + customer.id + '" type="button">View orders</button></td>' +
      '<td><div class="row-actions"><button class="small-button" data-action="edit" data-id="' + customer.id + '" type="button">Edit</button>' +
      '<button class="small-button delete-small" data-action="delete" data-id="' + customer.id + '" type="button">Delete</button></div></td>';
    table.appendChild(row);
  });

}

// Show each saved order and its action buttons.

function renderOrders() {
  const table = document.getElementById("orders-table");
  table.innerHTML = "";
  const search = document.getElementById("order-search").value.trim().toLowerCase();
  const searchPhone = phoneDigits(search);
  const visibleOrders = orders.filter(function (order) {
    const nameMatches = String(order.customerName).toLowerCase().includes(search);
    const phoneMatches = searchPhone && phoneDigits(order.customerPhone || "").includes(searchPhone);
    return !search || nameMatches || phoneMatches;
  });

  document.getElementById("orders-count").textContent = search
    ? visibleOrders.length + " of " + orders.length + " orders"
    : orders.length + " orders";
  const emptyMessage = document.getElementById("orders-empty");
  emptyMessage.textContent = search ? "No orders found for this customer." : "Orders will appear here after you place them.";
  emptyMessage.classList.toggle("hidden", visibleOrders.length > 0);

  visibleOrders.forEach(function (order) {
    const itemNames = order.items.map(function (item) {
      return safeText(item.name) + " × " + item.quantity;
    }).join(", ");
    const row = document.createElement("tr");
    row.innerHTML =
      '<td><strong>' + safeText(order.orderNumber || "#" + String(order.id).slice(-6)) + '</strong></td>' +
      '<td>' + safeText(order.customerName) + '</td>' +
      '<td>' + safeText(order.customerPhone || "—") + '</td>' +
      '<td class="order-items-cell">' + itemNames + '</td>' +
      '<td><strong>' + money(order.total) + '</strong></td>' +
      '<td>' + safeText(order.date) + '</td>' +
      '<td><div class="row-actions"><button class="small-button" data-order-action="edit" data-id="' + order.id + '" type="button">Edit</button>' +
      '<button class="small-button delete-small" data-order-action="delete" data-id="' + order.id + '" type="button">Delete</button></div></td>';
    table.appendChild(row);
  });
}

document.getElementById("order-search").addEventListener("input", renderOrders);

document.getElementById("orders-table").addEventListener("click", function (event) {
  if (!isAdmin) return;
  const button = event.target.closest("button[data-order-action]");
  if (!button) return;

  const orderId = Number(button.dataset.id);
  const order = orders.find(function (item) {
    return item.id === orderId;
  });

  if (button.dataset.orderAction === "edit") {
    openOrderEditor(order);
  }

  if (button.dataset.orderAction === "delete") {
    askBeforeRemove("Remove Order", "Delete order #" + String(order.id).slice(-6) + "?", function () {
      
      // Return the items from this deleted order to stock.

      order.items.forEach(function (item) {
        const product = products.find(function (menuItem) {
          return menuItem.id === item.id;
        });
        if (product && order.stockCounted) {
          product.stock = product.stock + item.quantity;
          product.sold = Math.max(0, product.sold - item.quantity);
        }
      });
      orders = orders.filter(function (item) {
        return item.id !== orderId;
      });
      saveData("grillmaster-products", products);
      saveData("grillmaster-orders", orders);
      renderMenu();
      renderProducts();
      renderOrders();
    });
  }
});

function openOrderEditor(order) {
  editingOrderId = order.id;
  fillCustomerSelect(document.getElementById("edit-order-customer"), order.customerId);

  const itemList = document.getElementById("edit-order-items");
  itemList.innerHTML = "";
  order.items.forEach(function (item, index) {
    const row = document.createElement("div");
    row.className = "edit-order-item";
    row.innerHTML = '<label for="edit-quantity-' + index + '">' + safeText(item.name) + ' <small>' + money(item.price) + '</small></label>' +
      '<input id="edit-quantity-' + index + '" class="input-field edit-quantity" data-index="' + index + '" type="number" min="0" step="1" value="' + item.quantity + '">';
    itemList.appendChild(row);
  });

  updateOrderEditTotal(order);
  document.getElementById("order-modal").classList.remove("hidden");
}

function updateOrderEditTotal(order) {
  let total = 0;
  document.querySelectorAll(".edit-quantity").forEach(function (input) {
    const item = order.items[Number(input.dataset.index)];
    total = total + item.price * Number(input.value || 0);
  });
  document.getElementById("edit-order-total").textContent = money(total);
}

document.getElementById("edit-order-items").addEventListener("input", function () {
  const order = orders.find(function (item) {
    return item.id === editingOrderId;
  });
  if (order) updateOrderEditTotal(order);
});

document.getElementById("edit-order-form").addEventListener("submit", function (event) {
  event.preventDefault();
  const order = orders.find(function (item) {
    return item.id === editingOrderId;
  });
  if (!order) return;

  const customerId = document.getElementById("edit-order-customer").value;
  const customer = customers.find(function (item) {
    return String(item.id) === customerId;
  });

  const newItems = [];
  let itemCount = 0;
  let notEnoughStock = false;

  document.querySelectorAll(".edit-quantity").forEach(function (input) {
    const oldItem = order.items[Number(input.dataset.index)];
    const newQuantity = Number(input.value || 0);
    newItems.push({
      id: oldItem.id,
      name: oldItem.name,
      price: oldItem.price,
      quantity: newQuantity
    });
    if (newQuantity > 0) itemCount = itemCount + 1;

    const product = products.find(function (menuItem) {
      return menuItem.id === oldItem.id;
    });
    const extraItems = newQuantity - oldItem.quantity;
    if (product && extraItems > product.stock) {
      notEnoughStock = true;
    }
  });

  if (notEnoughStock) {
    alert("There is not enough stock for that quantity.");
    return;
  }

  if (itemCount === 0) {
    alert("An order must have at least one item. Delete the order if you do not need it.");
    return;
  }

  // Give stock back when the order quantity goes down.
  order.items.forEach(function (oldItem, index) {
    const newItem = newItems[index];
    const product = products.find(function (menuItem) {
      return menuItem.id === oldItem.id;
    });
    if (product) {
      const quantityChange = newItem.quantity - oldItem.quantity;
      product.stock = product.stock - quantityChange;
      product.sold = Math.max(0, product.sold + quantityChange);
    }
  });

  order.items = newItems.filter(function (item) {
    return item.quantity > 0;
  });

  order.customerId = customer ? customer.id : "walk-in";
  order.customerName = customer ? customer.name : "Walk-in Customer";
  order.customerPhone = customer ? customer.phone : "";
  order.total = 0;
  order.items.forEach(function (item) {
    order.total = order.total + item.price * item.quantity;
  });
  order.stockCounted = true;

  saveData("grillmaster-products", products);
  saveData("grillmaster-orders", orders);
  closeOrderEditor();
  renderMenu();
  renderProducts();
  renderOrders();
});

function closeOrderEditor() {
  editingOrderId = null;
  document.getElementById("order-modal").classList.add("hidden");
}

document.getElementById("close-order-modal").addEventListener("click", closeOrderEditor);
document.getElementById("order-modal").addEventListener("click", function (event) {
  if (event.target.id === "order-modal") closeOrderEditor();
});

// Show a clear confirmation before deleting something.
function askBeforeRemove(title, message, action) {
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-text").textContent = message;
  confirmAction = action;
  document.getElementById("confirm-modal").classList.remove("hidden");
}

document.getElementById("confirm-yes").addEventListener("click", function () {
  if (confirmAction) confirmAction();
  confirmAction = null;
  document.getElementById("confirm-modal").classList.add("hidden");
});

document.getElementById("confirm-no").addEventListener("click", function () {
  confirmAction = null;
  document.getElementById("confirm-modal").classList.add("hidden");
});

document.getElementById("confirm-modal").addEventListener("click", function (event) {
  if (event.target.id === "confirm-modal") {
    confirmAction = null;
    this.classList.add("hidden");
  }
});

function renderAll() {
  useWalkInCustomer();
  renderMenu();
  renderCart();
  renderProducts();
  renderCustomers();
  renderOrders();
}
