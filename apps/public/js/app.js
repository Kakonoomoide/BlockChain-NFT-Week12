"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const navToggle = document.querySelector("[data-nav-toggle]");
  const mobileNav = document.querySelector("#mobile-nav");

  navToggle?.addEventListener("click", () => {
    const expanded = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!expanded));
    mobileNav?.classList.toggle("hidden", expanded);
  });

  document.querySelectorAll("[data-dismiss]").forEach((button) => {
    button.addEventListener("click", () => {
      button.closest("[data-dismissible]")?.remove();
    });
  });

  const cards = [...document.querySelectorAll("[data-nft-card]")];
  if (!cards.length) return;

  const filterButtons = [...document.querySelectorAll("[data-filter]")];
  const search = document.querySelector("[data-nft-search]");
  const emptyState = document.querySelector("[data-empty-state]");
  let activeFilter = "all";

  const updateCards = () => {
    const term = search?.value.trim().toLocaleLowerCase("id") || "";
    let visibleCount = 0;

    cards.forEach((card) => {
      const matchesFilter =
        activeFilter === "all" ||
        (activeFilter === "sale" && card.dataset.forSale === "true") ||
        (activeFilter === "mine" && card.dataset.owned === "true");
      const matchesSearch = card.dataset.search.includes(term);
      const isVisible = matchesFilter && matchesSearch;
      card.classList.toggle("hidden", !isVisible);
      if (isVisible) visibleCount += 1;
    });

    emptyState?.classList.toggle("hidden", visibleCount > 0);
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      filterButtons.forEach((filterButton) => {
        const selected = filterButton === button;
        filterButton.setAttribute("aria-pressed", String(selected));
        filterButton.classList.toggle("border-[#171717]", selected);
        filterButton.classList.toggle("bg-[#ecebea]", selected);
        filterButton.classList.toggle("border-transparent", !selected);
        filterButton.classList.toggle("bg-white", !selected);
      });
      updateCards();
    });
  });

  search?.addEventListener("input", updateCards);
});
