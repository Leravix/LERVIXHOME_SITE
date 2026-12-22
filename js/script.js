/* ============================================================
   LERVIXHOME — скрипты сайта
   Файл: js/script.js
   Содержит: мобильное меню, модальное окно заявки, проверку
   форм, фильтры каталога, галерею объекта, поиск с главной
   и рендеринг карточек недвижимости.
   ============================================================ */

'use strict';

/* ---------- Вспомогательные функции ---------- */

const $ = (selector, ctx = document) => ctx.querySelector(selector);
const $$ = (selector, ctx = document) => Array.from(ctx.querySelectorAll(selector));

/* Форматирование цены: 24900000 -> "24 900 000 ₽" */
function formatPrice(value) {
  return value.toLocaleString('ru-RU') + ' ₽';
}

/* Склонение слова "объект": 1 объект / 2 объекта / 5 объектов */
function pluralObjects(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'объект';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'объекта';
  return 'объектов';
}

/* Сохранение заявки в localStorage браузера (демо-режим) */
function saveRequest(data) {
  try {
    const key = 'lh_requests';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    list.push(Object.assign({ date: new Date().toISOString(), page: location.pathname }, data));
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    /* localStorage может быть недоступен — игнорируем */
  }
}

/* ---------- Шапка: мобильное меню ---------- */

function initHeader() {
  const burger = $('#burger');
  const nav = $('#nav');

  if (!burger || !nav) return;

  burger.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    burger.classList.toggle('is-open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
  });

  /* Меню закрывается при клике на любой пункт */
  $$('a', nav).forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  function closeMenu() {
    nav.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  }
}

/* ---------- Модальное окно «Оставить заявку» ---------- */

function initModal() {
  const modal = $('#modal');
  if (!modal) return;

  const box = $('.modal__box', modal);
  const form = $('[data-form]', modal);
  const success = $('[data-success]', modal);
  const topicInput = form ? $('[data-topic]', form) : null;

  /* Открытие: кнопки с атрибутом data-modal-open.
     В data-topic можно передать тему заявки (например, «Просмотр объекта»). */
  $$('[data-modal-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (topicInput && btn.dataset.topic) {
        topicInput.value = btn.dataset.topic;
      }
      open();
    });
  });

  /* Закрытие: крестик, клик по затемнению */
  $$('[data-modal-close]', modal).forEach((el) => {
    el.addEventListener('click', close);
  });

  /* Закрытие по клавише Esc */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  function open() {
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const firstField = $('input[name="name"]', modal);
    if (firstField) setTimeout(() => firstField.focus(), 150);
  }

  function close() {
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
    /* Готовим окно к следующему открытию */
    if (success) success.hidden = true;
    if (form) {
      form.hidden = false;
      form.reset();
      $$('.field', form).forEach((f) => {
        f.classList.remove('is-error');
        const err = $('.field__error', f);
        if (err) err.textContent = '';
      });
    }
    if (topicInput) topicInput.value = '';
  }

  /* Успешная отправка из модальной формы */
  if (form && success) {
    form.addEventListener('lh:success', () => {
      form.hidden = true;
      success.hidden = false;
    });
  }
}

/* ---------- Проверка (валидация) форм ---------- */

const validators = {
  name: (value) => {
    const v = value.trim();
    if (v.length < 2 || !/^[А-Яа-яЁёA-Za-z\s\-]{2,40}$/.test(v)) {
      return 'Введите имя (минимум 2 буквы)';
    }
    return '';
  },
  phone: (value) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 11) {
      return 'Введите телефон, например +7 (999) 123-45-67';
    }
    return '';
  }
};

function initForms() {
  $$('form[data-validate]').forEach((form) => {
    /* Поля с проверкой */
    $$('[data-field]', form).forEach((input) => {
      const field = input.closest('.field');
      input.addEventListener('input', () => {
        if (field) {
          field.classList.remove('is-error');
          const err = $('.field__error', field);
          if (err) err.textContent = '';
        }
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let valid = true;
      const data = { topic: '' };

      $$('[data-field]', form).forEach((input) => {
        const rule = validators[input.dataset.field];
        if (!rule) return;
        const message = rule(input.value);
        const field = input.closest('.field');
        const err = field ? $('.field__error', field) : null;
        if (message) {
          valid = false;
          if (field) field.classList.add('is-error');
          if (err) err.textContent = message;
        } else {
          data[input.name] = input.value.trim();
        }
      });

      if (!valid) return;

      const topic = $('[data-topic]', form);
      if (topic) data.topic = topic.value;

      /* Сохраняем заявку и показываем подтверждение */
      saveRequest(data);
      form.dispatchEvent(new CustomEvent('lh:success', { bubbles: true, detail: data }));

      /* Для встроенных форм заменяем форму блоком благодарности */
      const inlineSuccess = $('[data-inline-success]', form.closest('[data-form-container]') || document);
      if (inlineSuccess && !form.closest('.modal')) {
        form.hidden = true;
        inlineSuccess.hidden = false;
      } else {
        form.reset();
      }
    });
  });
}

/* ---------- Карточка объекта (общая для каталога и похожих) ---------- */

function cardHTML(obj) {
  const typeLabel = LH.types[obj.type] || obj.type;
  const cityLabel = LH.cities[obj.city] || obj.city;
  const roomsLabel = obj.rooms === 1 ? '1 комната' : obj.rooms + ' комнаты';
  return `
    <a class="card" href="object.html?id=${obj.id}">
      <div class="card__img">
        <img src="${obj.images[0]}" alt="${obj.title}">
        <span class="card__badge">${typeLabel}</span>
      </div>
      <div class="card__body">
        <div class="card__price">${formatPrice(obj.price)}</div>
        <div class="card__title">${obj.title}</div>
        <div class="card__address">${obj.address}, ${cityLabel}</div>
        <ul class="card__params">
          <li>${obj.area} м²</li>
          <li>${roomsLabel}</li>
          <li>${obj.floor === '2 этажа' ? '2 этажа' : obj.floor + ' этаж'}</li>
        </ul>
        <span class="btn btn--outline card__btn">Подробнее</span>
      </div>
    </a>`;
}

/* ---------- Главная: популярные предложения ---------- */

function initPopular() {
  const grid = $('#popularGrid');
  if (!grid) return;
  const popular = LH.objects.filter((o) => o.popular);
  grid.innerHTML = popular.map(cardHTML).join('');
}

/* ---------- Главная: поиск недвижимости ---------- */

function initSearch() {
  const form = $('#searchForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = $('#searchType').value;
    const city = $('#searchCity').value;
    const price = $('#searchPrice').value.trim();

    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (city) params.set('city', city);
    if (price && !isNaN(Number(price))) params.set('price', price);

    location.href = 'catalog.html' + (params.toString() ? '?' + params : '');
  });
}

/* ---------- Каталог: фильтрация, сортировка, счётчик ---------- */

function initCatalog() {
  const grid = $('#catalogGrid');
  if (!grid) return;

  const chips = $$('.chip');
  const citySelect = $('#filterCity');
  const roomsSelect = $('#filterRooms');
  const priceMin = $('#priceMin');
  const priceMax = $('#priceMax');
  const sortSelect = $('#filterSort');
  const counter = $('#filterCounter');
  const emptyBlock = $('#catalogEmpty');
  const resetBtn = $('#filterReset');
  const emptyReset = $('#emptyReset');

  /* Читаем параметры из адресной строки (пришли с поиска на главной) */
  const url = new URLSearchParams(location.search);

  const state = {
    type: url.get('type') || 'all',
    city: url.get('city') || 'any',
    rooms: 'any',
    priceMin: null,
    priceMax: url.get('price') ? Number(url.get('price')) : null,
    sort: 'default'
  };

  /* Синхронизируем элементы управления с состоянием */
  chips.forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.type === state.type);
    chip.addEventListener('click', () => {
      state.type = chip.dataset.type;
      chips.forEach((c) => c.classList.toggle('is-active', c === chip));
      render();
    });
  });

  if (citySelect) {
    if (state.city !== 'any' && !citySelect.querySelector(`option[value="${state.city}"]`)) {
      state.city = 'any';
    }
    citySelect.value = state.city;
    citySelect.addEventListener('change', () => {
      state.city = citySelect.value;
      render();
    });
  }

  if (roomsSelect) {
    roomsSelect.addEventListener('change', () => {
      state.rooms = roomsSelect.value;
      render();
    });
  }

  if (priceMin) {
    priceMin.addEventListener('input', () => {
      state.priceMin = priceMin.value ? Number(priceMin.value) : null;
      render();
    });
  }

  if (priceMax) {
    if (state.priceMax) priceMax.value = state.priceMax;
    priceMax.addEventListener('input', () => {
      state.priceMax = priceMax.value ? Number(priceMax.value) : null;
      render();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.sort = sortSelect.value;
      render();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', reset);
  }
  if (emptyReset) {
    emptyReset.addEventListener('click', reset);
  }

  function reset() {
    state.type = 'all';
    state.city = 'any';
    state.rooms = 'any';
    state.priceMin = null;
    state.priceMax = null;
    state.sort = 'default';

    chips.forEach((c) => c.classList.toggle('is-active', c.dataset.type === 'all'));
    if (citySelect) citySelect.value = 'any';
    if (roomsSelect) roomsSelect.value = 'any';
    if (priceMin) priceMin.value = '';
    if (priceMax) priceMax.value = '';
    if (sortSelect) sortSelect.value = 'default';

    /* Очищаем адресную строку от параметров поиска */
    if (location.search) {
      history.replaceState(null, '', location.pathname);
    }
    render();
  }

  function applyFilters(list) {
    return list.filter((o) => {
      if (state.type !== 'all' && o.type !== state.type) return false;
      if (state.city !== 'any' && o.city !== state.city) return false;
      if (state.rooms !== 'any') {
        if (state.rooms === '4') {
          if (o.rooms < 4) return false;
        } else if (String(o.rooms) !== state.rooms) {
          return false;
        }
      }
      if (state.priceMin !== null && o.price < state.priceMin) return false;
      if (state.priceMax !== null && o.price > state.priceMax) return false;
      return true;
    });
  }

  function applySort(list) {
    const sorted = list.slice();
    if (state.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    if (state.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    if (state.sort === 'area-desc') sorted.sort((a, b) => b.area - a.area);
    return sorted;
  }

  function render() {
    const result = applySort(applyFilters(LH.objects));
    grid.innerHTML = result.map(cardHTML).join('');

    if (counter) {
      counter.textContent = `Найдено ${result.length} ${pluralObjects(result.length)}`;
    }

    if (emptyBlock) {
      emptyBlock.hidden = result.length > 0;
      grid.hidden = result.length === 0;
    }
  }

  render();
}

/* ---------- Страница объекта ---------- */

function initObject() {
  const page = $('#objectPage');
  if (!page) return;

  const notFound = $('#objectNotFound');

  /* Определяем объект по параметру id в адресе.
     Если id не указан — показываем первый объект каталога. */
  const rawId = new URLSearchParams(location.search).get('id');
  const obj = rawId === null
    ? LH.objects[0]
    : (LH.objects.find((o) => o.id === Number(rawId)) || null);

  if (!obj) {
    page.hidden = true;
    if (notFound) notFound.hidden = false;
    return;
  }

  document.title = obj.title + ' — LERVIXHOME';

  /* Заголовок и хлебные крошки */
  $('#objCrumb').textContent = obj.title;
  $('#objTitle').textContent = obj.title;

  const cityLabel = LH.cities[obj.city] || obj.city;
  const metaBadge = $('#objMetaBadge');
  if (metaBadge) metaBadge.textContent = LH.types[obj.type] || obj.type;
  $('#objMetaText').textContent = `${cityLabel}, ${obj.district}, ${obj.metro}`;

  /* Цена и параметры */
  $('#objPrice').textContent = formatPrice(obj.price);
  $('#objArea').textContent = obj.area + ' м²';
  $('#objRooms').textContent = obj.rooms === 1 ? '1 комната' : obj.rooms + ' комнаты';
  $('#objFloor').textContent = obj.floor;

  /* Преимущества */
  const advBox = $('#objAdvantages');
  if (advBox) {
    advBox.innerHTML = obj.advantages.map((a) => `<span class="object__advantage">${a}</span>`).join('');
  }

  /* Описание */
  $('#objDescription').textContent = obj.description;

  /* Характеристики */
  const features = [
    ['Тип объекта', LH.types[obj.type]],
    ['Планировка', obj.plan],
    ['Ремонт', obj.repair],
    ['Год постройки', String(obj.year)],
    ['Район', obj.district],
    ['Метро / транспорт', obj.metro],
    ['Этаж', obj.floor],
    ['Площадь', obj.area + ' м²'],
    ['Количество комнат', String(obj.rooms)],
    ['Адрес', obj.address]
  ];
  const featuresTable = $('#objFeatures');
  if (featuresTable) {
    featuresTable.innerHTML = features
      .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
      .join('');
  }

  /* Менеджер */
  const manager = LH.managers[obj.manager] || LH.managers.anna;
  const mPhoto = $('#managerPhoto');
  if (mPhoto) {
    mPhoto.src = manager.photo;
    mPhoto.alt = manager.name;
  }
  $('#managerName').textContent = manager.name;
  $('#managerRole').textContent = manager.role;
  const mPhone = $('#managerPhone');
  mPhone.textContent = manager.phone;
  mPhone.href = 'tel:' + manager.phoneHref;

  /* Темы для заявок */
  $$('[data-topic]').forEach((btn) => {
    const topic = `«${obj.title}» — ${btn.dataset.topic}`;
    btn.setAttribute('data-topic', topic);
  });

  /* Галерея */
  const mainImg = $('#galleryMain');
  const counterEl = $('#galleryCounter');
  const thumbsBox = $('#galleryThumbs');
  let index = 0;
  const images = obj.images;

  function showImage(i) {
    index = (i + images.length) % images.length;
    mainImg.src = images[index];
    mainImg.alt = obj.title + ' — фото ' + (index + 1);
    counterEl.textContent = `${index + 1} / ${images.length}`;
    $$('.gallery__thumb', thumbsBox).forEach((t, ti) => {
      t.classList.toggle('is-active', ti === index);
    });
  }

  if (thumbsBox) {
    thumbsBox.innerHTML = images
      .map((src, i) => `
        <button class="gallery__thumb" type="button" aria-label="Фото ${i + 1}">
          <img src="${src}" alt="Фото ${i + 1}: ${obj.title}">
        </button>`)
      .join('');
    $$('.gallery__thumb', thumbsBox).forEach((thumb, i) => {
      thumb.addEventListener('click', () => showImage(i));
    });
  }

  const prevBtn = $('#galleryPrev');
  const nextBtn = $('#galleryNext');
  if (prevBtn) prevBtn.addEventListener('click', () => showImage(index - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => showImage(index + 1));

  /* Листание стрелками клавиатуры */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showImage(index - 1);
    if (e.key === 'ArrowRight') showImage(index + 1);
  });

  showImage(0);

  /* Похожие объекты: сначала того же типа с близкой ценой, затем остальные */
  const similar = LH.objects
    .filter((o) => o.id !== obj.id)
    .sort((a, b) => {
      const aSame = a.type === obj.type ? 0 : 1;
      const bSame = b.type === obj.type ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return Math.abs(a.price - obj.price) - Math.abs(b.price - obj.price);
    })
    .slice(0, 3);

  const similarGrid = $('#similarGrid');
  if (similarGrid) similarGrid.innerHTML = similar.map(cardHTML).join('');
}

/* ---------- Услуги: кнопки выбора услуги в форме ---------- */

function initServices() {
  const select = $('#serviceSelect');
  const formSection = $('#request');
  if (!select || !formSection) return;

  $$('[data-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      select.value = btn.dataset.service;
      formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const nameInput = $('#request [name="name"]');
      if (nameInput) setTimeout(() => nameInput.focus(), 600);
    });
  });
}

/* ---------- Текущий год в подвале ---------- */

function initYear() {
  $$('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
}

/* ---------- Запуск ---------- */

document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initModal();
  initForms();
  initYear();
  initPopular();
  initSearch();
  initCatalog();
  initObject();
  initServices();
});
