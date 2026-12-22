"use strict";

const KEY = "meal-expenses";
const FRIENDS = ["Gevinu", "Minosh"];
const $ = (id) => document.getElementById(id);

// Amounts are stored as whole cents so that totals are always exact.
let data = load();

function load() {
  const saved = localStorage.getItem(KEY);
  if (!saved) return { friends: [...FRIENDS], expenses: [] };
  const stored = JSON.parse(saved);
  // Replace the old placeholder names, but keep any name the user has chosen.
  stored.friends = stored.friends.map((name, i) => (name === `Friend ${i + 1}` ? FRIENDS[i] : name));
  return stored;
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function money(cents) {
  return "Rs. " + (cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function sum(expenses) {
  return expenses.reduce((total, e) => total + e.cents, 0);
}

// Adds a table row. Content is set as text, never HTML, so notes are safe to display.
function addRow(body, cells, numericFrom) {
  const row = body.insertRow();
  cells.forEach((content, i) => {
    const cell = row.insertCell();
    cell.append(content);
    if (i >= numericFrom) cell.className = "num";
  });
}

function makeButton(text, className, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.className = className;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

function rename(index) {
  const name = prompt("Friend's name:", data.friends[index]);
  if (!name || !name.trim()) return;
  data.friends[index] = name.trim().slice(0, 40);
  save();
  render();
}

function remove(id) {
  if (!confirm("Delete this expense?")) return;
  data.expenses = data.expenses.filter((e) => e.id !== id);
  save();
  render();
}

// Clears a total once it has been paid, by deleting the expenses that make it up.
function markPaid(name, expenses) {
  const period = $("month").value || "all time";
  const count = expenses.length === 1 ? "1 expense" : `${expenses.length} expenses`;
  if (!confirm(`${name}: ${money(sum(expenses))} paid for ${period}?\n\nThis permanently deletes ${count} and resets the total to zero.`)) return;
  const paid = new Set(expenses.map((e) => e.id));
  data.expenses = data.expenses.filter((e) => !paid.has(e.id));
  save();
  render();
}

function paidButton(name, expenses) {
  const button = makeButton("Paid", "paid", `Mark total for ${name} as paid`, () => markPaid(name, expenses));
  button.disabled = expenses.length === 0;
  return button;
}

// Builds one friend's own expense list.
function expenseSection(name, expenses) {
  const section = $("list-template").content.firstElementChild.cloneNode(true);
  section.querySelector("h2").textContent = `${name}'s expenses`;
  const body = section.querySelector("tbody");
  for (const e of expenses) {
    const button = makeButton("Delete", "delete", `Delete ${name}'s ${e.meal} on ${e.date}`, () => remove(e.id));
    const meal = e.meal === "breakfast" ? "Breakfast" : "Lunch";
    addRow(body, [e.date, meal, e.note, money(e.cents), button], 3);
  }
  section.querySelector(".scroll").hidden = expenses.length === 0;
  section.querySelector(".hint").hidden = expenses.length > 0;
  return section;
}

function render() {
  const month = $("month").value;
  const shown = data.expenses
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  const totals = (list) => {
    const breakfast = sum(list.filter((e) => e.meal === "breakfast"));
    const lunch = sum(list.filter((e) => e.meal === "lunch"));
    return [money(breakfast), money(lunch), money(breakfast + lunch)];
  };

  const selected = $("friend").value || "0";
  $("friend").replaceChildren(...data.friends.map((name, i) => new Option(name, i)));
  $("friend").value = selected;

  $("summary").replaceChildren();
  data.friends.forEach((name, i) => {
    const button = makeButton(name, "name", `Rename ${name}`, () => rename(i));
    const own = shown.filter((e) => e.friend === i);
    addRow($("summary"), [button, ...totals(own), paidButton(name, own)], 1);
  });
  $("grand").replaceChildren();
  addRow($("grand"), ["Both", ...totals(shown), paidButton("Both", shown)], 1);

  $("lists").replaceChildren(
    ...data.friends.map((name, i) => expenseSection(name, shown.filter((e) => e.friend === i)))
  );
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const date = $("date").value;
  data.expenses.push({
    id: Math.max(0, ...data.expenses.map((e) => e.id)) + 1,
    date,
    friend: Number($("friend").value),
    meal: $("meal").value,
    cents: Math.round(Number($("amount").value) * 100),
    note: $("note").value.trim(),
  });
  save();
  // Switch to the month of the new expense so it is visible.
  if ($("month").value) $("month").value = date.slice(0, 7);
  $("amount").value = "";
  $("note").value = "";
  render();
  $("amount").focus();
});

$("month").addEventListener("input", render);

$("date").value = today();
$("month").value = today().slice(0, 7);
render();
