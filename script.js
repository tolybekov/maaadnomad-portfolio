function createFallbackItems(kind, count, prefix, mediaCount) {
  return Array.from({ length: count }, (_, index) => {
    const label = `${prefix}-${String(index + 1).padStart(2, "0")}`;
    const mediaType = kind === "videos" ? "video" : "image";

    return {
      id: label,
      label,
      kind,
      title: label,
      media: Array.from({ length: mediaCount }, (_, mediaIndex) => ({
        type: mediaType,
        src: "",
        poster: "",
        alt: `${label} media ${mediaIndex + 1}`,
      })),
    };
  });
}

let portfolioItems = {
  designs: createFallbackItems("designs", 18, "TH", 4),
  videos: createFallbackItems("videos", 12, "VD", 1),
};

const page = document.querySelector(".portfolio-page");
const gridView = document.querySelector("[data-grid-view]");
const itemView = document.querySelector("[data-item-view]");
const grid = document.querySelector("[data-portfolio-grid]");
const zoomToggle = document.querySelector("[data-zoom-toggle]");
const filterButtons = document.querySelectorAll("[data-filter]");
const backButton = document.querySelector("[data-back]");
const prevMediaButton = document.querySelector("[data-prev-media]");
const nextMediaButton = document.querySelector("[data-next-media]");
const designCarousel = document.querySelector("[data-design-carousel]");
const videoStage = document.querySelector("[data-video-stage]");
const mediaCounter = document.querySelector("[data-media-counter]");
const itemLabel = document.querySelector("[data-item-label]");

const supabaseConfig = window.MAAADNOMAD_SUPABASE_CONFIG ?? {};
const supabaseUrl = (supabaseConfig.url ?? "")
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/$/, "");
const supabaseKey = supabaseConfig.anonKey ?? "";
const hasSupabaseConfig =
  /^https:\/\/.+\.supabase\.co$/.test(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseKey.includes("YOUR_SUPABASE");

let activeFilter = "designs";
let activeItem = null;
let activeMediaIndex = 0;

function getItemsForActiveFilter() {
  return portfolioItems[activeFilter] ?? [];
}

function getPlaceholderCount(item) {
  return item.kind === "videos" ? 1 : 4;
}

function getItemMedia(item) {
  if (item.media?.length) {
    return item.media;
  }

  const type = item.kind === "videos" ? "video" : "image";
  return Array.from({ length: getPlaceholderCount(item) }, (_, index) => ({
    type,
    src: "",
    poster: "",
    alt: `${item.label} media ${index + 1}`,
  }));
}

function createPlaceholder(kind) {
  const placeholder = document.createElement("div");
  placeholder.className = kind === "videos" ? "video-placeholder" : "design-placeholder";

  if (kind === "videos") {
    const play = document.createElement("span");
    play.className = "play-symbol";
    play.setAttribute("aria-hidden", "true");
    placeholder.append(play);
  }

  return placeholder;
}

function getVideoPoster(item) {
  const media = getItemMedia(item);
  const posterFromVideo = media.find((mediaItem) => mediaItem.poster)?.poster;
  const posterFromImageRow = media.find(
    (mediaItem) => mediaItem.type === "image" && mediaItem.src
  )?.src;

  return posterFromVideo || posterFromImageRow || "";
}

function enableDesignZoom(slide, image) {
  slide.classList.add("has-zoom");

  image.addEventListener("mousemove", (event) => {
    const rect = image.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    image.style.setProperty("--zoom-x", `${Math.max(0, Math.min(100, x))}%`);
    image.style.setProperty("--zoom-y", `${Math.max(0, Math.min(100, y))}%`);
  });

  image.addEventListener("mouseenter", () => {
    slide.classList.add("is-zooming");
  });

  image.addEventListener("mouseleave", () => {
    slide.classList.remove("is-zooming");
  });
}

function createThumbnail(item) {
  const media = document.createElement("div");
  media.className = "portfolio-media";
  media.dataset.kind = item.kind;

  const itemMedia = getItemMedia(item);
  const firstMedia = itemMedia[0];

  if (item.kind === "videos") {
    const poster = getVideoPoster(item);

    if (poster) {
      const image = document.createElement("img");
      image.src = poster;
      image.alt = item.title;
      image.loading = "lazy";
      media.append(image);
    }

    return media;
  }

  if (!firstMedia?.src) {
    return media;
  }

  const image = document.createElement("img");
  image.src = firstMedia.src;
  image.alt = firstMedia.alt || item.title;
  image.loading = "lazy";
  media.append(image);
  return media;
}

function renderItems() {
  grid.replaceChildren();

  getItemsForActiveFilter().forEach((item) => {
    const button = document.createElement("button");
    button.className = "portfolio-item";
    button.type = "button";
    button.setAttribute("aria-label", `Open ${item.label}`);
    button.addEventListener("click", () => openItem(item));
    button.append(createThumbnail(item));

    const label = document.createElement("span");
    label.className = "portfolio-label";
    label.textContent = item.label;
    button.append(label);

    grid.append(button);
  });
}

function renderDesignView(item) {
  const media = getItemMedia(item);
  designCarousel.replaceChildren();
  videoStage.replaceChildren();

  media.forEach((mediaItem, index) => {
    const slide = document.createElement("figure");
    slide.className = "design-slide";
    slide.dataset.index = String(index);

    if (mediaItem.src) {
      const image = document.createElement("img");
      image.src = mediaItem.src;
      image.alt = mediaItem.alt || `${item.label} image ${index + 1}`;
      image.loading = "lazy";
      slide.append(image);
      enableDesignZoom(slide, image);
    } else {
      slide.append(createPlaceholder("designs"));
    }

    designCarousel.append(slide);
  });

  designCarousel.hidden = false;
  videoStage.hidden = true;
  prevMediaButton.hidden = media.length <= 1;
  nextMediaButton.hidden = media.length <= 1;
  updateMediaState(0);
}

function renderVideoView(item) {
  const media = getItemMedia(item);
  const videoMedia = media.find((mediaItem) => mediaItem.type === "video");
  const poster = getVideoPoster(item);
  designCarousel.replaceChildren();
  videoStage.replaceChildren();

  if (videoMedia?.src) {
    const video = document.createElement("video");
    video.className = "video-player";
    video.src = videoMedia.src;
    video.poster = poster;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    videoStage.append(video);
  } else if (poster) {
    const preview = document.createElement("div");
    preview.className = "video-poster-preview";

    const image = document.createElement("img");
    image.src = poster;
    image.alt = `${item.label} video preview`;
    preview.append(image);

    const play = document.createElement("span");
    play.className = "play-symbol";
    play.setAttribute("aria-hidden", "true");
    preview.append(play);

    videoStage.append(preview);
  } else {
    videoStage.append(createPlaceholder("videos"));
  }

  designCarousel.hidden = true;
  videoStage.hidden = false;
  prevMediaButton.hidden = true;
  nextMediaButton.hidden = true;
  updateMediaState(0);
}

function updateMediaState(index) {
  if (!activeItem) {
    return;
  }

  const media = getItemMedia(activeItem);
  activeMediaIndex = Math.max(0, Math.min(index, media.length - 1));
  itemLabel.textContent = activeItem.label;

  if (activeItem.kind === "designs") {
    mediaCounter.textContent =
      media.length > 1
        ? `${String(activeMediaIndex + 1).padStart(2, "0")} / ${String(media.length).padStart(2, "0")}`
        : "";

    const activeSlide = designCarousel.querySelector(
      `[data-index="${activeMediaIndex}"]`
    );
    activeSlide?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  } else {
    mediaCounter.textContent = "";
  }
}

function openItem(item) {
  activeItem = item;
  activeMediaIndex = 0;
  page.classList.add("is-item-view");
  gridView.hidden = true;
  itemView.hidden = false;

  if (item.kind === "videos") {
    renderVideoView(item);
  } else {
    renderDesignView(item);
  }

  window.history.replaceState(null, "", `#${item.label}`);
}

function closeItem() {
  activeItem = null;
  activeMediaIndex = 0;
  itemView.hidden = true;
  gridView.hidden = false;
  page.classList.remove("is-item-view");
  videoStage.replaceChildren();
  window.history.replaceState(null, "", window.location.pathname);
}

function setActiveFilter(filter) {
  activeFilter = filter;

  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === filter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  renderItems();
}

function toggleZoom() {
  const isZoomed = page.classList.toggle("is-zoomed");
  zoomToggle.textContent = isZoomed ? "-" : "+";
  zoomToggle.setAttribute("aria-label", isZoomed ? "Zoom out" : "Zoom in");
  zoomToggle.setAttribute("aria-pressed", String(isZoomed));
}

function showNextMedia(direction) {
  if (!activeItem || activeItem.kind !== "designs") {
    return;
  }

  const media = getItemMedia(activeItem);
  const nextIndex = (activeMediaIndex + direction + media.length) % media.length;
  updateMediaState(nextIndex);
}

function syncCarouselIndex() {
  if (!activeItem || activeItem.kind !== "designs") {
    return;
  }

  const slides = [...designCarousel.querySelectorAll(".design-slide")];
  const carouselCenter =
    designCarousel.scrollLeft + designCarousel.getBoundingClientRect().width / 2;
  const closestSlide = slides.reduce(
    (closest, slide, index) => {
      const distance = Math.abs(
        slide.offsetLeft + slide.offsetWidth / 2 - carouselCenter
      );
      return distance < closest.distance ? { index, distance } : closest;
    },
    { index: 0, distance: Number.POSITIVE_INFINITY }
  );

  activeMediaIndex = closestSlide.index;
  updateMediaState(activeMediaIndex);
}

async function loadPortfolioItems() {
  if (!hasSupabaseConfig) {
    renderItems();
    return;
  }

  const requestHeaders = {
    apikey: supabaseKey,
    "Content-Type": "application/json",
  };

  let items = [];
  try {
    const itemsResponse = await fetch(
      `${supabaseUrl}/rest/v1/portfolio_items?select=id,label,kind,title,sort_order&is_active=eq.true&order=sort_order.asc`,
      { headers: requestHeaders }
    );

    if (!itemsResponse.ok) {
      throw new Error("Could not load portfolio items.");
    }

    items = await itemsResponse.json();
  } catch {
    renderItems();
    return;
  }

  if (!items?.length) {
    renderItems();
    return;
  }

  const itemIds = items.map((item) => item.id);
  let mediaRows = [];

  try {
    const mediaResponse = await fetch(
      `${supabaseUrl}/rest/v1/portfolio_item_media?select=item_id,media_type,url,poster_url,alt_text,sort_order&item_id=in.(${itemIds.join(
        ","
      )})&order=sort_order.asc`,
      { headers: requestHeaders }
    );

    if (!mediaResponse.ok) {
      throw new Error("Could not load portfolio media.");
    }

    mediaRows = await mediaResponse.json();
  } catch {
    renderItems();
    return;
  }

  const mediaByItem = new Map();
  (mediaRows ?? []).forEach((mediaRow) => {
    const media = mediaByItem.get(mediaRow.item_id) ?? [];
    media.push({
      type: mediaRow.media_type,
      src: mediaRow.url,
      poster: mediaRow.poster_url ?? "",
      alt: mediaRow.alt_text ?? "",
    });
    mediaByItem.set(mediaRow.item_id, media);
  });

  portfolioItems = { designs: [], videos: [] };
  items.forEach((item) => {
    const kind = item.kind === "videos" ? "videos" : "designs";
    portfolioItems[kind].push({
      id: item.id,
      label: item.label,
      kind,
      title: item.title || item.label,
      media: mediaByItem.get(item.id) ?? [],
    });
  });

  renderItems();
  openHashItem();
}

function openHashItem() {
  const label = decodeURIComponent(window.location.hash.replace("#", ""));
  if (!label) {
    return;
  }

  const item = [...portfolioItems.designs, ...portfolioItems.videos].find(
    (portfolioItem) => portfolioItem.label === label
  );

  if (item) {
    activeFilter = item.kind;
    setActiveFilter(item.kind);
    openItem(item);
  }
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => setActiveFilter(button.dataset.filter));
});

zoomToggle.addEventListener("click", toggleZoom);
backButton.addEventListener("click", closeItem);
prevMediaButton.addEventListener("click", () => showNextMedia(-1));
nextMediaButton.addEventListener("click", () => showNextMedia(1));
designCarousel.addEventListener("scroll", () => {
  window.clearTimeout(designCarousel.scrollTimer);
  designCarousel.scrollTimer = window.setTimeout(syncCarouselIndex, 80);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeItem) {
    closeItem();
  }

  if (event.key === "ArrowLeft") {
    showNextMedia(-1);
  }

  if (event.key === "ArrowRight") {
    showNextMedia(1);
  }
});

setActiveFilter(activeFilter);
openHashItem();
loadPortfolioItems();
