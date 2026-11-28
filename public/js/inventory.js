import { CONFIG } from './config.js?v=1.6.0';
import { ITEMS } from './items.js?v=1.6.0';

export class InventorySystem {
  constructor(onChange = null) {
    this.hotbar = new Array(CONFIG.HOTBAR_SLOTS).fill(null);
    this.backpack = new Array(CONFIG.BACKPACK_SLOTS).fill(null);
    this.activeHotbarIndex = 0;
    this.maxWeight = CONFIG.MAX_CARRY_WEIGHT;
    this.onChange = onChange;
  }

  notify() {
    if (this.onChange) this.onChange(this);
  }

  reset() {
    this.hotbar.fill(null);
    this.backpack.fill(null);
    this.activeHotbarIndex = 0;
    this.notify();
  }

  getSlot(zone, index) {
    const arr = zone === 'hotbar' ? this.hotbar : this.backpack;
    if (index < 0 || index >= arr.length) return null;
    return arr[index];
  }

  setSlot(zone, index, value) {
    const arr = zone === 'hotbar' ? this.hotbar : this.backpack;
    if (index < 0 || index >= arr.length) return;
    arr[index] = value;
  }

  getActiveSlot() {
    return this.hotbar[this.activeHotbarIndex] || null;
  }

  getActiveItem() {
    const slot = this.hotbar[this.activeHotbarIndex];
    if (!slot) return null;
    return {
      ...slot,
      def: ITEMS[slot.itemId]
    };
  }

  selectHotbar(index) {
    const clamped = ((index % CONFIG.HOTBAR_SLOTS) + CONFIG.HOTBAR_SLOTS) % CONFIG.HOTBAR_SLOTS;
    if (this.activeHotbarIndex !== clamped) {
      this.activeHotbarIndex = clamped;
      this.notify();
    }
  }

  cycleHotbar(delta) {
    this.selectHotbar(this.activeHotbarIndex + (delta > 0 ? 1 : -1));
  }

  getTotalWeight() {
    let sum = 0;
    for (const s of this.hotbar) {
      if (s && ITEMS[s.itemId]) sum += ITEMS[s.itemId].weight * s.count;
    }
    for (const s of this.backpack) {
      if (s && ITEMS[s.itemId]) sum += ITEMS[s.itemId].weight * s.count;
    }
    return Math.round(sum * 100) / 100;
  }

  isOverweight() {
    return this.getTotalWeight() >= CONFIG.OVERWEIGHT_THRESHOLD;
  }

  countItem(itemId) {
    let total = 0;
    for (const s of this.hotbar) if (s && s.itemId === itemId) total += s.count;
    for (const s of this.backpack) if (s && s.itemId === itemId) total += s.count;
    return total;
  }

  hasItem(itemId, minCount = 1) {
    return this.countItem(itemId) >= minCount;
  }

  findItemLocation(itemId) {
    for (let i = 0; i < this.hotbar.length; i++) {
      if (this.hotbar[i] && this.hotbar[i].itemId === itemId) {
        return { zone: 'hotbar', index: i, slot: this.hotbar[i] };
      }
    }
    for (let i = 0; i < this.backpack.length; i++) {
      if (this.backpack[i] && this.backpack[i].itemId === itemId) {
        return { zone: 'backpack', index: i, slot: this.backpack[i] };
      }
    }
    return null;
  }

  addItem(itemId, count = 1, customDurability = null, customLoadedAmmo = null) {
    const def = ITEMS[itemId];
    if (!def || count <= 0) return { added: 0, remaining: count, reason: 'invalid' };

    const availWeight = Math.max(0, this.maxWeight - this.getTotalWeight());
    const maxByWeight = def.weight > 0 ? Math.floor((availWeight + 0.0001) / def.weight) : count;

    if (maxByWeight <= 0) {
      return { added: 0, remaining: count, reason: 'overweight' };
    }

    let toAdd = Math.min(count, maxByWeight);
    let added = 0;

    // 1. Empilha em pilhas ja existentes (Hotbar depois Mochila)
    if (def.maxStack > 1) {
      for (const arr of [this.hotbar, this.backpack]) {
        for (let i = 0; i < arr.length && toAdd > 0; i++) {
          const slot = arr[i];
          if (slot && slot.itemId === itemId && slot.count < def.maxStack) {
            const space = def.maxStack - slot.count;
            const move = Math.min(space, toAdd);
            slot.count += move;
            toAdd -= move;
            added += move;
          }
        }
      }
    }

    // 2. Preenche slots vazios (itens equipaveis priorizam Hotbar se houver vaga; materiais vao p/ Mochila primeiro)
    const targetOrder = def.equippable
      ? [
          { zone: 'hotbar', arr: this.hotbar },
          { zone: 'backpack', arr: this.backpack }
        ]
      : [
          { zone: 'backpack', arr: this.backpack },
          { zone: 'hotbar', arr: this.hotbar }
        ];

    for (const { arr } of targetOrder) {
      for (let i = 0; i < arr.length && toAdd > 0; i++) {
        if (!arr[i]) {
          const put = Math.min(def.maxStack, toAdd);
          arr[i] = {
            itemId,
            count: put,
            durability:
              customDurability !== null
                ? customDurability
                : def.maxDurability
                ? def.maxDurability
                : null,
            loadedAmmo:
              customLoadedAmmo !== null
                ? customLoadedAmmo
                : def.type === 'ranged'
                ? def.magSize
                : undefined
          };
          toAdd -= put;
          added += put;
        }
      }
    }

    if (added > 0) this.notify();

    const remaining = count - added;
    let reason = 'ok';
    if (remaining > 0) {
      reason = maxByWeight < count && added === maxByWeight ? 'overweight' : 'no_slots';
    }
    return { added, remaining, reason };
  }

  consumeItemById(itemId, amount = 1) {
    if (this.countItem(itemId) < amount) return false;
    let rem = amount;

    // Consome primeiro da Mochila para preservar atalhos da Hotbar sempre que possivel
    for (const arr of [this.backpack, this.hotbar]) {
      for (let i = 0; i < arr.length && rem > 0; i++) {
        const slot = arr[i];
        if (slot && slot.itemId === itemId) {
          const take = Math.min(slot.count, rem);
          slot.count -= take;
          rem -= take;
          if (slot.count <= 0) arr[i] = null;
        }
      }
    }
    this.notify();
    return true;
  }

  removeSlotAmount(zone, index, amount = 1) {
    const slot = this.getSlot(zone, index);
    if (!slot || amount <= 0) return null;

    const take = Math.min(slot.count, amount);
    const removed = {
      itemId: slot.itemId,
      count: take,
      durability: slot.durability,
      loadedAmmo: slot.loadedAmmo
    };

    slot.count -= take;
    if (slot.count <= 0) {
      this.setSlot(zone, index, null);
    }
    this.notify();
    return removed;
  }

  damageSlotTool(zone, index, wear = 2) {
    const slot = this.getSlot(zone, index);
    if (!slot || slot.durability === null || slot.durability === undefined) return { broken: false };
    slot.durability = Math.max(0, slot.durability - wear);
    if (slot.durability <= 0) {
      const brokenId = slot.itemId;
      this.setSlot(zone, index, null);
      this.notify();
      return { broken: true, itemId: brokenId };
    }
    this.notify();
    return { broken: false };
  }

  damageToolById(itemId, wear = 2) {
    const loc = this.findItemLocation(itemId);
    if (!loc) return { broken: false };
    return this.damageSlotTool(loc.zone, loc.index, wear);
  }

  damageActiveTool(wear = 1) {
    return this.damageSlotTool('hotbar', this.activeHotbarIndex, wear);
  }

  moveOrSwap(fromZone, fromIdx, toZone, toIdx) {
    if (fromZone === toZone && fromIdx === toIdx) return false;
    const src = this.getSlot(fromZone, fromIdx);
    if (!src) return false;
    const dst = this.getSlot(toZone, toIdx);
    const def = ITEMS[src.itemId];

    if (dst && dst.itemId === src.itemId && def.maxStack > 1 && dst.count < def.maxStack) {
      const space = def.maxStack - dst.count;
      const move = Math.min(space, src.count);
      dst.count += move;
      src.count -= move;
      if (src.count <= 0) this.setSlot(fromZone, fromIdx, null);
      this.notify();
      return true;
    }

    this.setSlot(toZone, toIdx, src);
    this.setSlot(fromZone, fromIdx, dst);
    this.notify();
    return true;
  }

  quickTransfer(zone, index) {
    const src = this.getSlot(zone, index);
    if (!src) return false;
    const targetZone = zone === 'hotbar' ? 'backpack' : 'hotbar';
    const targetArr = targetZone === 'hotbar' ? this.hotbar : this.backpack;
    const def = ITEMS[src.itemId];

    // Tenta empilhar primeiro
    if (def.maxStack > 1) {
      for (let i = 0; i < targetArr.length; i++) {
        if (targetArr[i] && targetArr[i].itemId === src.itemId && targetArr[i].count < def.maxStack) {
          this.moveOrSwap(zone, index, targetZone, i);
          if (!this.getSlot(zone, index)) return true;
        }
      }
    }

    // Procura slot livre no destino
    for (let i = 0; i < targetArr.length; i++) {
      if (!targetArr[i]) {
        return this.moveOrSwap(zone, index, targetZone, i);
      }
    }

    // Se destino for Hotbar e estiver cheia, troca com o slot ativo da Hotbar!
    if (targetZone === 'hotbar') {
      return this.moveOrSwap(zone, index, 'hotbar', this.activeHotbarIndex);
    }
    return false;
  }

  splitSlot(zone, index) {
    const src = this.getSlot(zone, index);
    if (!src || src.count < 2) return false;

    const half = Math.floor(src.count / 2);
    for (const [zName, arr] of [
      ['backpack', this.backpack],
      ['hotbar', this.hotbar]
    ]) {
      for (let i = 0; i < arr.length; i++) {
        if (!arr[i]) {
          src.count -= half;
          arr[i] = {
            itemId: src.itemId,
            count: half,
            durability: src.durability
          };
          this.notify();
          return { zone: zName, index: i };
        }
      }
    }
    return false;
  }
}
