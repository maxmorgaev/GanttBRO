/* ============================================================
   GanttBRO v2 — конфликт-группы (R22, R23, R24, R25)
   Ручные «или-или» группы из 2+ взаимоисключающих инициатив через
   общий `conflictGroup` id. Все участники активной группы (≥2) видимо
   подсвечены как конкурирующие — стиль независим от цвета команды и
   виден в обоих режимах (bars.js/lanes.js добавляют .is-conflict по
   ctx.conflictIds). Группа из <2 участников распадается. Разрешение
   ручное: лишние возвращаются в бэклог или удаляются (U10), авто-
   отбрасывания нет.
   Чистая логика тестируется node:test (KTD8).
   ============================================================ */

// ---------- Чистая логика ----------

// Размеры групп: groupId → число участников.
function groupSizes(initiatives) {
  const sizes = new Map();
  for (const it of initiatives) {
    if (it.conflictGroup) sizes.set(it.conflictGroup, (sizes.get(it.conflictGroup) || 0) + 1);
  }
  return sizes;
}

/**
 * Множество id инициатив в активной конфликт-группе (≥2 участников) —
 * для подсветки в обоих режимах.
 * @param {object[]} initiatives
 * @returns {Set<string>}
 */
export function conflictMemberIds(initiatives) {
  const sizes = groupSizes(initiatives);
  const ids = new Set();
  for (const it of initiatives) {
    if (it.conflictGroup && sizes.get(it.conflictGroup) >= 2) ids.add(it.id);
  }
  return ids;
}

/**
 * Активные конфликт-группы (≥2 участников): [{groupId, memberIds}].
 * @param {object[]} initiatives
 * @returns {{groupId:string, memberIds:string[]}[]}
 */
export function conflictGroups(initiatives) {
  const map = new Map();
  for (const it of initiatives) {
    if (!it.conflictGroup) continue;
    if (!map.has(it.conflictGroup)) map.set(it.conflictGroup, []);
    map.get(it.conflictGroup).push(it.id);
  }
  return [...map.entries()]
    .filter(([, ids]) => ids.length >= 2)
    .map(([groupId, memberIds]) => ({ groupId, memberIds }));
}

/**
 * Партнёры инициативы по конфликт-группе (другие участники той же группы).
 * @param {object[]} initiatives
 * @param {string} id
 * @returns {object[]}
 */
export function conflictPartners(initiatives, id) {
  const item = initiatives.find((it) => it.id === id);
  if (!item || !item.conflictGroup) return [];
  return initiatives.filter((it) => it.id !== id && it.conflictGroup === item.conflictGroup);
}

/**
 * Добавить `otherId` в конфликт-группу `selectedId` (создать группу,
 * если у выбранной её нет). Чистая.
 * @param {object[]} initiatives
 * @param {string} selectedId
 * @param {string} otherId
 * @param {() => string} makeGroupId - генератор id новой группы
 * @returns {object[]}
 */
export function addConflict(initiatives, selectedId, otherId, makeGroupId) {
  if (selectedId === otherId) return initiatives;
  const sel = initiatives.find((it) => it.id === selectedId);
  const other = initiatives.find((it) => it.id === otherId);
  if (!sel || !other) return initiatives;
  const groupId = sel.conflictGroup || makeGroupId();
  return initiatives.map((it) =>
    it.id === selectedId || it.id === otherId ? { ...it, conflictGroup: groupId } : it
  );
}

/**
 * Убрать инициативу из её конфликт-группы; если в группе осталось <2
 * участников — распустить остаток. Чистая.
 * @param {object[]} initiatives
 * @param {string} id
 * @returns {object[]}
 */
export function removeConflict(initiatives, id) {
  const item = initiatives.find((it) => it.id === id);
  if (!item || !item.conflictGroup) return initiatives;
  const groupId = item.conflictGroup;
  const cleared = initiatives.map((it) => (it.id === id ? { ...it, conflictGroup: null } : it));
  return dissolveUndersized(cleared, groupId);
}

/**
 * Распустить конфликт-группы с <2 участниками (всем участникам таких
 * групп conflictGroup → null). С `onlyGroupId` — только указанную.
 * Чистая.
 * @param {object[]} initiatives
 * @param {string|null} [onlyGroupId]
 * @returns {object[]}
 */
export function dissolveUndersized(initiatives, onlyGroupId = null) {
  const sizes = groupSizes(initiatives);
  return initiatives.map((it) => {
    if (
      it.conflictGroup &&
      sizes.get(it.conflictGroup) < 2 &&
      (onlyGroupId === null || it.conflictGroup === onlyGroupId)
    ) {
      return { ...it, conflictGroup: null };
    }
    return it;
  });
}
