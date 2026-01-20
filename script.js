document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    const STORAGE_KEY = 'mnm_hero_data_v1';

    if (window.electronAPI) {
        console.log("Electron API detected successfully.");
    } else {
        console.warn("Electron API NOT detected - persistence will fall back to localStorage.");
    }

    let saveTimeout;
    let editingAttackCard = null;
    let heroPoints = 1;

    // --- DOM Elements ---
    const elements = {
        heroName: document.getElementById('heroName'),
        realName: document.getElementById('realName'),
        powerLevel: document.getElementById('powerLevel'),
        spentPP: document.getElementById('spentPP'),
        totalPP: document.getElementById('totalPP'),
        inputs: document.querySelectorAll('input, textarea, select'),
        abilities: document.querySelectorAll('.ability-input'),
        defenses: document.querySelectorAll('.defense-input'),
        advantagesList: document.getElementById('advantages-list'),
        powersList: document.getElementById('powers-list'),
        complications: document.getElementById('complications'),
        addSkillBtn: document.getElementById('addSkillBtn'),
        addAdvBtn: document.getElementById('addAdvantageBtn'),
        addPowerBtn: document.getElementById('addPowerBtn'),
        addEquipBtn: document.getElementById('addEquipBtn'),
        addAttackBtn: document.getElementById('addAttackBtn'),
        equipmentsList: document.getElementById('equipments-list'),
        attacksList: document.getElementById('attacks-list'),
        resetBtn: document.getElementById('resetBtn'),
        saveBtn: document.getElementById('saveBtn'),
        saveStatus: document.getElementById('saveStatus')
    };

    // --- Core Logic ---

    function calculatePoints() {
        let totalSpent = 0;

        // Abilities: 2 PP per rank
        let abilityCost = 0;
        elements.abilities.forEach(input => {
            const val = parseInt(input.value) || 0;
            abilityCost += val * 2;
        });
        document.getElementById('abilitiesCost').textContent = `${abilityCost} PP`;
        totalSpent += abilityCost;

        // Defenses: 1 PP per rank added
        let defenseCost = 0;
        elements.defenses.forEach(input => {
            const val = parseInt(input.value) || 0;
            defenseCost += val;
        });
        document.getElementById('defensesCost').textContent = `${defenseCost} PP`;
        totalSpent += defenseCost;

        // Skills: 1 PP per 2 ranks
        let skillRanksTotal = 0;
        document.querySelectorAll('.skill-ranks').forEach(input => {
            skillRanksTotal += parseInt(input.value) || 0;
        });
        const skillCost = skillRanksTotal / 2;
        document.getElementById('skillsCost').textContent = `${skillCost} PP`;
        totalSpent += skillCost;

        // Advantages: 1 PP per rank
        let advCost = 0;
        document.querySelectorAll('.adv-ranks').forEach(input => {
            advCost += parseInt(input.value) || 0;
        });
        document.getElementById('advantagesCost').textContent = `${advCost} PP`;
        totalSpent += advCost;

        // Powers: Manual cost entry
        // Powers: Tabs
        let powerCost = 0;
        document.querySelectorAll('.power-tab').forEach(tab => {
            powerCost += parseInt(tab.dataset.cost) || 0;
        });
        document.getElementById('powersCost').textContent = `${powerCost} PP`;
        totalSpent += powerCost;

        // --- Equipment Points (EP) ---
        // 1 rank of Equipment advantage = 5 EP
        let availableEP = 0;
        document.querySelectorAll('.advantage-card').forEach(card => {
            const advName = (card.querySelector('.adv-name')?.value || '').trim().toLowerCase();
            if (advName === 'equipamento' || advName === 'equipment') {
                const ranks = parseInt(card.querySelector('.adv-ranks')?.value) || 0;
                availableEP += ranks * 5;
            }
        });

        let totalEP = 0;
        document.querySelectorAll('#equipments-list .power-cost').forEach(input => {
            totalEP += parseInt(input.value) || 0;
        });

        const equipCostDisplay = document.getElementById('equipCost');
        if (equipCostDisplay) {
            equipCostDisplay.textContent = `${totalEP} / ${availableEP} EP`;
            equipCostDisplay.style.color = (totalEP > availableEP) ? 'var(--danger)' : 'var(--accent)';
        }

        // Update Header totals
        const pl = parseInt(elements.powerLevel.value) || 10;
        const maxPP = pl * 15;
        elements.spentPP.textContent = totalSpent;
        elements.totalPP.textContent = maxPP;

        if (totalSpent > maxPP) {
            elements.spentPP.style.color = 'var(--danger)';
        } else {
            elements.spentPP.style.color = 'var(--accent)';
        }
    }

    function getProtectionRanks() {
        let total = 0;
        document.querySelectorAll('.power-tab').forEach(tab => {
            const name = (tab.dataset.name || '').toLowerCase();
            // Simple check: Is it Protection?
            // "proteção" or "protection"
            if (name.includes('proteção') || name.includes('protection') || name.includes('protecao')) {
                // Use the explicit Rank field if available, otherwise fallback to Cost
                // We stored rank in tab.dataset.rank
                const rank = parseInt(tab.dataset.rank);

                if (!isNaN(rank)) {
                    total += rank;
                } else {
                    // Fallback to cost if rank not set (legacy or error)
                    total += parseInt(tab.dataset.cost) || 0;
                }
            }
        });
        return total;
    }

    function updateDerivedStats() {
        // Map stats to values
        const stats = {};
        elements.abilities.forEach(input => {
            stats[input.dataset.stat] = parseInt(input.value) || 0;
        });

        // 1. Defenses Base
        document.getElementById('def-dodge-base').textContent = stats.agl;
        document.getElementById('def-parry-base').textContent = stats.fgt;
        document.getElementById('def-fort-base').textContent = stats.sta;
        document.getElementById('def-will-base').textContent = stats.awe;

        // 2. Defense Totals
        const defMap = {
            dodge: 'agl', parry: 'fgt', fort: 'sta', will: 'awe' // tough removed from map
        };

        for (const [def, stat] of Object.entries(defMap)) {
            const base = stats[stat];
            const added = parseInt(document.querySelector(`.defense-input[data-def="${def}"]`)?.value) || 0;
            document.getElementById(`def-${def}-total`).textContent = base + added;
        }

        // Toughness Special Case (Derived directly + Protection if added later)
        // Toughness Special Case (Derived directly + Protection if added later)
        const toughBtn = document.getElementById('def-tough-btn');
        if (toughBtn) {
            const miscInput = document.getElementById('def-tough-misc');
            const misc = miscInput ? (parseInt(miscInput.value) || 0) : 0;
            const protection = getProtectionRanks();

            // Debug text update
            const breakdown = document.getElementById('tough-breakdown');
            if (breakdown) {
                breakdown.textContent = `(Base ${stats.sta} + Extras ${misc} + Prot ${protection})`;
            }

            toughBtn.textContent = stats.sta + misc + protection;
        }

        // 3. Initiative (AGL + Improved Initiative advantage)
        let initiativeBonus = stats.agl;

        // Check for "Iniciativa Aprimorada" advantage (robust check)
        document.querySelectorAll('.advantage-card').forEach(card => {
            const advName = (card.querySelector('.adv-name')?.value || '').trim().toLowerCase();
            if (advName === 'iniciativa aprimorada' ||
                advName === 'improved initiative' ||
                advName.includes('iniciativa aprimorada') ||
                advName.includes('improved initiative')) {
                const ranks = parseInt(card.querySelector('.adv-ranks')?.value) || 0;
                initiativeBonus += (ranks * 4); // +4 per rank
            }
        });

        const initiativeDisplay = document.getElementById('initiative-display');
        if (initiativeDisplay) {
            initiativeDisplay.textContent = initiativeBonus >= 0 ? `+${initiativeBonus}` : initiativeBonus;
        }

        // 4. Skills (Static + Dynamic) - 1 PP per 2 Ranks
        // Handle Static Skills
        document.querySelectorAll('.static-skill').forEach(row => {
            const statKey = row.dataset.stat; // e.g., 'agl'
            const abilityVal = stats[statKey] || 0;
            const ranks = parseInt(row.querySelector('.skill-ranks').value) || 0;
            const misc = parseInt(row.querySelector('.skill-misc').value) || 0;
            row.querySelector('.skill-total').textContent = abilityVal + ranks + misc;
        });

        // Handle Custom Dynamic Skills
        document.querySelectorAll('#custom-skills-list .skill-row').forEach(row => {
            const abilityKey = row.dataset.stat; // Get from data attribute
            const ranks = parseInt(row.querySelector('.skill-ranks').value) || 0;
            const misc = parseInt(row.querySelector('.skill-misc').value) || 0;
            const abilityVal = stats[abilityKey] || 0;
            row.querySelector('.skill-total').textContent = abilityVal + ranks + misc;
        });
    }

    function fullUpdate() {
        updateDerivedStats();
        calculatePoints();
        triggerAutosave();
    }

    // --- Dynamic Rows ---

    function addSkill(data = {}) {
        const template = document.getElementById('skill-template');
        if (!template) return; // No template, skills are static only

        const clone = template.content.cloneNode(true);
        const row = clone.querySelector('.skill-row');

        // Set the label and data attribute for the ability
        const label = row.querySelector('.skill-label');
        if (data.name && data.ability) {
            const abilityMap = {
                str: 'FOR', sta: 'VIG', agl: 'AGI', dex: 'DES',
                fgt: 'LUT', int: 'INT', awe: 'PRO', pre: 'PRE'
            };
            const abilityAbbr = abilityMap[data.ability] || 'FOR';
            label.textContent = `${data.name.toUpperCase()} (${abilityAbbr})`;
            row.dataset.stat = data.ability; // Store ability in data attribute
            row.dataset.skillName = data.name; // Store name for saving
        }

        // Set ranks and misc if provided
        if (data.ranks) row.querySelector('.skill-ranks').value = data.ranks;
        if (data.misc) row.querySelector('.skill-misc').value = data.misc;

        // Listeners for this new row
        row.querySelectorAll('input').forEach(el => {
            el.addEventListener('input', fullUpdate);
        });

        row.querySelector('.delete-btn').addEventListener('click', () => {
            row.remove();
            fullUpdate();
        });

        // Listener for Dice Roll
        const rollBtn = row.querySelector('.roll-btn');
        if (rollBtn) {
            rollBtn.addEventListener('click', () => {
                const totalSpan = row.querySelector('.skill-total');
                const skillLabel = label.textContent || "PERÍCIA";
                const mod = parseInt(totalSpan.textContent) || 0;
                showDiceResult(skillLabel, mod);
            });
        }

        // Append to custom skills container if it exists
        const customSkillsList = document.getElementById('custom-skills-list');
        if (customSkillsList) {
            customSkillsList.appendChild(row);
        }
        fullUpdate();
    }

    function updateAdvantageDescription(card) {
        const name = card.querySelector('.adv-name').value.trim();
        let rankInputEl = card.querySelector('.adv-ranks');
        let rank = parseInt(rankInputEl.value) || 1;
        const descInput = card.querySelector('.adv-desc');
        let newDesc = descInput.value;

        // Find the original definition from MNM_DATA
        let originalAdv = null;
        for (const cat in MNM_DATA.ADVANTAGES) {
            originalAdv = MNM_DATA.ADVANTAGES[cat].find(a => a.name === name);
            if (originalAdv) break;
        }

        if (!originalAdv) return; // Keep current if not found in data

        const originalDesc = originalAdv.desc;
        const maxRank = originalAdv.max || null;

        // Enforce Max Rank
        if (maxRank && rank > maxRank) {
            rank = maxRank;
            rankInputEl.value = maxRank;
        }

        // Specific Logic for Ranked Advantages
        if (name === "Iniciativa Aprimorada") {
            newDesc = originalDesc.replace(/\+4/, `+${rank * 4}`);
        } else if (["Ataque à Distância", "Ataque Corpo-a-Corpo", "Arma Improvisada", "Maestria em Arremesso", "Rolamento Defensivo"].includes(name)) {
            newDesc = originalDesc.replace(/\+1/, `+${rank}`);
        } else if (name === "Armação") {
            newDesc = originalDesc.replace(/mais um aliado/, `mais ${rank} aliado(s)`);
        } else if (name === "Evasão Combate") {
            newDesc = originalDesc.replace("+2", rank >= 2 ? "+5" : "+2");
        } else if (name === "Ataque Dominó") {
            if (rank >= 2) {
                newDesc = originalDesc.replace("Uma segunda graduação nesta vantagem permite que você ataque capangas que não estejam adjacentes, movendo-se entre os ataques se necessário.", "**Com 2 graduações, você pode atacar capangas que não estejam adjacentes, movendo-se entre os ataques se necessário.**");
            } else {
                newDesc = originalDesc;
            }
        } else if (name === "Crítico Aprimorado") {
            const threat = 20 - Math.min(rank, 4);
            newDesc = originalDesc.replace("19 ou 20", `${threat}-20`);
            if (rank > 4) newDesc += ` (Máximo de 4 graduações para margem de ameaça reached: 16-20)`;
        } else if (name === "Ataque Preciso") {
            if (rank >= 4) {
                newDesc = "Você ignora as penalidades no teste de ataque devido a cobertura e camuflagem para TODOS os seus ataques (corpo-a-corpo e à distância). Cobertura total ainda o impeça de realizar ataques.";
            } else {
                newDesc = `Você ignora penalidades por cobertura ou camuflagem para um tipo de ataque (corpo-a-corpo ou à distância). Com rank ${rank}, você tem ${rank} opções selecionadas.`;
            }
        } else if (name === "Atraente") {
            newDesc = originalDesc.replace("+2", rank >= 2 ? "+5" : "+2");
        } else if (name === "Idiomas") {
            const num = Math.pow(2, rank - 1);
            if (rank > 1) {
                newDesc = originalDesc.replace("sabe um idioma adicional", `sabe ${num} idiomas adicionais`);
            }
        } else if (name === "Tontear") {
            if (rank >= 2) {
                newDesc = originalDesc.replace("Compre duas graduaçoes desta vantagem para ser capaz de fazer as duas coisas.", "**Com 2 graduações, você é capaz de usar tanto Enganação quanto Intimidação para tontear.**");
            } else {
                newDesc = originalDesc;
            }
        } else if (name === "Capanga") {
            newDesc = originalDesc.replace("15 pontos de poder", `${rank * 15} pontos de poder`);
        } else if (name === "Equipamento") {
            newDesc = originalDesc.replace("5 pontos por graduação", `${rank * 5} pontos totais`);
        } else if (name === "Parceiro") {
            newDesc = originalDesc.replace("5 pontos de poder", `${rank * 5} pontos de poder`);
        } else if (name === "Inspirar") {
            const bonus = Math.min(rank, 5);
            newDesc = originalDesc.replace("+1 por graduação", `+${bonus} de bônus`);
        } else if (name === "Sorte") {
            newDesc = originalDesc.replace("igual à sua graduação de Sorte", `igual a ${rank} (graduação atual)`);
        } else {
            // Default to original if no specific logic
            newDesc = originalDesc;
        }

        descInput.value = newDesc;
    }

    function addAdvantage(data = {}) {
        const template = document.getElementById('advantage-template');
        if (!template) return;
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.advantage-card');

        // Default to collapsed? Or expanded? User requested collapsible.
        // Let's default to expanded, but allowing collapse.
        // Or if we want to mimic Equipment, add .collapsed class conditionally if we wanted default closed.
        // For now, start expanded.

        // Header Click for Accordion
        const header = card.querySelector('.power-header');
        if (header) {
            header.addEventListener('click', (e) => {
                if (e.target.tagName !== 'INPUT' && !e.target.closest('.row-actions')) {
                    card.classList.toggle('collapsed');
                }
            });
        }

        if (data.name) card.querySelector('.adv-name').value = data.name;
        if (data.ranks) card.querySelector('.adv-ranks').value = data.ranks;
        if (data.desc) card.querySelector('.adv-desc').value = data.desc;

        // Set max attribute on rank input if defined in data
        const rankInput = card.querySelector('.adv-ranks');
        if (data.name) {
            for (const cat in MNM_DATA.ADVANTAGES) {
                const advDef = MNM_DATA.ADVANTAGES[cat].find(a => a.name === data.name);
                if (advDef && advDef.max) {
                    rankInput.max = advDef.max;
                    break;
                }
            }
        }

        // Rank Change Listener for Dynamic Description
        rankInput.addEventListener('input', () => {
            updateAdvantageDescription(card);
            fullUpdate();
        });

        card.querySelectorAll('input, textarea').forEach(el => {
            if (el !== rankInput) {
                el.addEventListener('input', fullUpdate);
            }
        });

        // Initial update
        updateAdvantageDescription(card);

        card.querySelector('.delete-btn').addEventListener('click', () => {
            card.remove();
            fullUpdate();
        });

        elements.advantagesList.appendChild(card);
        fullUpdate();
    }

    function selectPower(tab) {
        const wasActive = tab.classList.contains('active');
        // Deselect all
        document.querySelectorAll('.power-tab').forEach(t => t.classList.remove('active'));

        const contentPane = document.getElementById('powers-content');
        if (!contentPane) return;

        if (wasActive) {
            contentPane.innerHTML = `<div style="display:flex; justify-content:center; align-items:center; height:100%; color: var(--text-muted); font-style: italic;">Selecione ou adicione um poder.</div>`;
            return;
        }

        tab.classList.add('active');

        contentPane.innerHTML = ''; // Clear

        const template = document.getElementById('power-template');
        if (!template) return;

        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.power-card');

        // Populate values
        const nameInput = card.querySelector('.power-name');
        const descInput = card.querySelector('.power-desc');
        const costInput = card.querySelector('.power-cost');
        const rankInput = card.querySelector('.power-rank'); // New field

        nameInput.value = tab.dataset.name || '';
        descInput.value = tab.dataset.desc || '';
        costInput.value = tab.dataset.cost || 1;

        // Handle Rank
        if (rankInput) {
            rankInput.value = tab.dataset.rank || 1;
        }

        if (tab.dataset.state) {
            card.dataset.state = tab.dataset.state;
            try {
                const state = JSON.parse(tab.dataset.state);
                if (state && state.powerCards && state.powerCards.length > 0) {
                    // Hide default description for detailed view
                    if (descInput) descInput.style.display = 'none';

                    // Create Detail Container
                    const detailsContainer = document.createElement('div');
                    detailsContainer.className = 'power-details-container';
                    detailsContainer.style.cssText = "display:flex; flex-direction:column; gap:8px; margin-top:10px;";

                    // Insert after header
                    const header = card.querySelector('.power-header');
                    if (header) {
                        header.parentNode.insertBefore(detailsContainer, header.nextSibling);
                    } else {
                        card.appendChild(detailsContainer);
                    }

                    // Render Structure (Step 1 placeholder)
                    renderPowerStructure(detailsContainer, state);
                }
            } catch (e) {
                console.error("Invalid state in tab", e);
            }
        }

        // Add listeners to update Tab data
        nameInput.addEventListener('input', () => {
            tab.dataset.name = nameInput.value;
            tab.querySelector('.tab-name').textContent = nameInput.value || "Sem Nome";
            fullUpdate();
        });
        descInput.addEventListener('input', () => {
            tab.dataset.desc = descInput.value;
            fullUpdate();
        });
        costInput.addEventListener('input', () => {
            tab.dataset.cost = costInput.value;
            const costEl = tab.querySelector('.tab-cost');
            if (costEl) costEl.textContent = `${costInput.value} PP`;
            fullUpdate();
        });

        // Rank Listener
        if (rankInput) {
            rankInput.addEventListener('input', () => {
                tab.dataset.rank = rankInput.value;
                fullUpdate(); // Triggers getProtectionRanks -> uses this new rank
            });
        }

        // Edit Button (Builder)
        const editBtn = card.querySelector('.edit-btn');
        if (editBtn) {
            editBtn.addEventListener('click', () => {
                const stateStr = tab.dataset.state;
                if (stateStr) {
                    try {
                        // Pass the tab element itself to preserve context
                        openPowerBuilder(tab);
                    } catch (e) {
                        console.error("Failed to parse power state", e);
                        alert("Erro ao abrir construtor.");
                    }
                } else {
                    alert("Dados do construtor ausentes.");
                }
            });
        }

        // Delete Button
        const deleteBtn = card.querySelector('.delete-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => {
                if (confirm("Remover este poder?")) {
                    tab.remove();
                    contentPane.innerHTML = `<div style="display:flex; justify-content:center; align-items:center; height:100%; color: var(--text-muted); font-style: italic;">Selecione ou adicione um poder.</div>`;
                    fullUpdate();
                }
            });
        }

        contentPane.appendChild(card);
    }

    function renderPowerStructure(container, state) {
        if (!state.powerCards || state.powerCards.length === 0) return;

        container.innerHTML = ''; // Ensure clean slate

        state.powerCards.forEach(power => {
            renderPowerBlock(container, power);
        });
    }

    function renderPowerBlock(container, power) {
        const block = document.createElement('div');
        block.className = 'power-block';
        block.style.cssText = "background:rgba(255,255,255,0.03); border-radius:4px; padding:8px; border-left:2px solid var(--accent); margin-bottom: 20px;";

        const header = document.createElement('div');
        header.style.cssText = "display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;";

        const title = document.createElement('strong');
        title.style.cssText = "color: var(--accent); font-size: 0.9rem; flex:1; display:flex; align-items:center;";

        // Tag Logic
        if (power.isLinked) {
            const tag = document.createElement('span');
            tag.className = 'linked-tag';
            tag.textContent = 'LIGADO';
            tag.style.marginRight = '8px';
            title.appendChild(tag);
        }

        if (power.alternateMode === 'alternate') {
            const tag = document.createElement('span');
            tag.className = 'alternate-tag';
            tag.textContent = 'ALTERNATIVO';
            tag.style.marginRight = '8px';
            title.appendChild(tag);
        } else if (power.alternateMode === 'dynamic') {
            const tag = document.createElement('span');
            tag.className = 'dynamic-tag';
            tag.textContent = 'DINÂMICO';
            tag.style.marginRight = '8px';
            title.appendChild(tag);
        }

        title.appendChild(document.createTextNode(power.name || power.effectBaseName || "Efeito"));

        const rankBadge = document.createElement('span');
        rankBadge.style.cssText = "background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:3px; font-size:0.75rem; color:#aaa;";
        rankBadge.textContent = `Graduação ${power.rank}`;

        header.appendChild(title);
        header.appendChild(rankBadge);
        block.appendChild(header);

        // Descriptor Tags
        if (power.descriptors) {
            const tags = power.descriptors.split(',').map(s => s.trim()).filter(s => s);
            if (tags.length > 0) {
                const tagContainer = document.createElement('div');
                tagContainer.style.cssText = "display:flex; flex-wrap:wrap; gap:4px; margin-bottom:6px; margin-left:2px;";

                tags.forEach(tag => {
                    const pill = document.createElement('span');
                    pill.style.cssText = "background:rgba(255,255,255,0.1); color:#ccc; font-size:0.65rem; padding:1px 6px; border-radius:10px; border:1px solid rgba(255,255,255,0.05);";
                    pill.textContent = tag;
                    tagContainer.appendChild(pill);
                });

                block.appendChild(tagContainer);
            }
        }

        const contentArea = document.createElement('div');

        if (power.alternateMode === 'alternate' && power.subEffects && power.subEffects.length > 0) {
            // Step 4: Alternate Switcher
            const switcherContainer = document.createElement('div');
            switcherContainer.style.cssText = "margin-bottom: 5px; display:flex; gap:5px; align-items:center;";

            const label = document.createElement('span');
            label.textContent = "Ativo:";
            label.style.fontSize = "0.7rem";
            label.style.color = "#888";

            const select = document.createElement('select');
            select.style.cssText = "background:rgba(0,0,0,0.5); border:1px solid #444; color:#ccc; font-size:0.8rem; padding:2px 4px; border-radius:3px; outline:none;";

            // Base Option
            const baseOpt = document.createElement('option');
            baseOpt.value = 'base';
            baseOpt.textContent = power.effectBaseName || "Base";
            select.appendChild(baseOpt);

            // Sub Options
            power.subEffects.forEach((sub, idx) => {
                const opt = document.createElement('option');
                opt.value = idx;
                opt.textContent = sub.name || sub.effectBaseName || `Alt ${idx + 1}`;
                select.appendChild(opt);
            });

            select.onchange = () => {
                contentArea.innerHTML = '';
                if (select.value === 'base') {
                    renderSmartDescription(contentArea, power.fullDesc || power.shortDesc || "Sem descrição.");
                } else {
                    const subIndex = parseInt(select.value);
                    const sub = power.subEffects[subIndex];
                    if (sub) {
                        renderSmartDescription(contentArea, sub.fullDesc || sub.shortDesc || "Sem descrição.");
                    }
                }
            };

            switcherContainer.appendChild(label);
            switcherContainer.appendChild(select);
            block.appendChild(switcherContainer);

            // Initial render (Base)
            renderSmartDescription(contentArea, power.fullDesc || power.shortDesc || "Sem descrição.");

        } else if (power.alternateMode === 'dynamic' && power.subEffects && power.subEffects.length > 0) {
            // Step 5: Dynamic List
            renderSmartDescription(contentArea, power.fullDesc || power.shortDesc || "Sem descrição.");

            const dynContainer = document.createElement('div');
            dynContainer.style.cssText = "margin-top:5px; padding-left:10px; border-left:1px dashed #666; display:none;";

            // Toggle Button
            const toggleDiv = document.createElement('div');
            toggleDiv.style.marginTop = "5px";
            const toggleBtn = document.createElement('button');
            toggleBtn.textContent = "Mostrar Efeitos Dinâmicos (" + power.subEffects.length + ")";
            toggleBtn.style.cssText = "background:rgba(255,255,255,0.1); border:none; color:#ccc; font-size:0.75rem; padding:2px 8px; border-radius:10px; cursor:pointer;";

            toggleBtn.onclick = () => {
                if (dynContainer.style.display === 'none') {
                    dynContainer.style.display = 'block';
                    toggleBtn.textContent = "Ocultar Efeitos Dinâmicos";
                    toggleBtn.style.background = "rgba(255,255,255,0.2)";
                } else {
                    dynContainer.style.display = 'none';
                    toggleBtn.textContent = "Mostrar Efeitos Dinâmicos (" + power.subEffects.length + ")";
                    toggleBtn.style.background = "rgba(255,255,255,0.1)";
                }
            };
            toggleDiv.appendChild(toggleBtn);
            contentArea.appendChild(toggleDiv);

            // Populate Container
            power.subEffects.forEach(sub => {
                const subBlock = document.createElement('div');
                subBlock.style.cssText = "margin-top:8px; margin-bottom:8px;";

                const subHeader = document.createElement('div');
                subHeader.textContent = sub.name || sub.effectBaseName || "Efeito Dinâmico";
                subHeader.style.cssText = "font-size:0.8rem; font-weight:bold; color:#aaa; margin-bottom:2px;";

                subBlock.appendChild(subHeader);
                renderSmartDescription(subBlock, sub.fullDesc || sub.shortDesc || "Sem descrição.");
                dynContainer.appendChild(subBlock);
            });

            contentArea.appendChild(dynContainer);
        } else {
            // Standard
            renderSmartDescription(contentArea, power.fullDesc || power.shortDesc || "Sem descrição.");
        }

        block.appendChild(contentArea);
        container.appendChild(block);
    }

    function renderSmartDescription(container, fullText) {
        if (!fullText) return;

        const wrapper = document.createElement('div');
        wrapper.style.cssText = "position:relative; font-size:0.9rem; color:#ddd; line-height:1.4; margin-bottom:5px;";

        const textContent = document.createElement('div');
        textContent.style.cssText = "display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-wrap; transition: all 0.2s ease;";
        textContent.textContent = fullText;
        wrapper.appendChild(textContent);

        // Simple heuristic for long text to avoid complex height checks at this stage
        if (fullText.length > 120 || fullText.split('\n').length > 3) {
            const toggleBtn = document.createElement('button');
            toggleBtn.textContent = "Ver Mais";
            toggleBtn.style.cssText = "background:none; border:none; color:var(--accent); font-size:0.8rem; cursor:pointer; padding:0; margin-top:2px;";

            toggleBtn.onclick = (e) => {
                e.stopPropagation();
                if (textContent.style.webkitLineClamp === '3') {
                    textContent.style.webkitLineClamp = 'unset';
                    toggleBtn.textContent = "Ver Menos";
                } else {
                    textContent.style.webkitLineClamp = '3';
                    toggleBtn.textContent = "Ver Mais";
                }
            };
            wrapper.appendChild(toggleBtn);
        }

        container.appendChild(wrapper);
    }

    function addPower(data = {}) {
        const sidebar = document.getElementById('powers-sidebar');
        if (!sidebar) return;

        const tab = document.createElement('div');
        tab.className = 'power-tab';

        // Store data
        tab.dataset.name = data.name || '';
        tab.dataset.desc = data.desc || '';
        tab.dataset.cost = data.cost || 1;

        // Initialize Rank
        let initialRank = data.rank;
        if (!initialRank) {
            // Try to deduce from state if available
            if (data.state && data.state.rank) {
                initialRank = data.state.rank; // If state has top-level rank
            }
            // Or maybe just default to 1?
            // Or default to cost? (often 1:1)
            // Let's default to cost for manual entry if not specified
            if (!initialRank) initialRank = data.cost || 1;
        }
        tab.dataset.rank = initialRank;

        if (data.state) tab.dataset.state = JSON.stringify(data.state);

        // Content
        const nameSpan = document.createElement('span');
        nameSpan.className = 'tab-name';
        nameSpan.textContent = data.name || "Novo Poder";
        tab.appendChild(nameSpan);

        const costDiv = document.createElement('div');
        costDiv.className = 'tab-cost';
        costDiv.textContent = `${data.cost || 1} PP`;
        tab.appendChild(costDiv);

        // Select on click
        tab.addEventListener('click', () => selectPower(tab));

        sidebar.appendChild(tab);

        // Select newly added
        selectPower(tab);
        fullUpdate();
    }

    function addEquipment(data = {}) {
        const template = document.getElementById('equip-template');
        if (!template) return;

        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.equipment-card');
        card.classList.add('collapsed');

        // Populate Fields
        const nameInput = card.querySelector('.power-name');
        const descInput = card.querySelector('.power-desc');
        const costInput = card.querySelector('.power-cost');

        if (data.name && nameInput) nameInput.value = data.name;
        if (data.desc && descInput) descInput.value = data.desc;
        if (data.cost && costInput) costInput.value = data.cost;

        // Persist Builder State
        if (data.state) {
            card.dataset.state = JSON.stringify(data.state);
        }

        // Input Listeners
        card.querySelectorAll('input, textarea').forEach(el => {
            el.addEventListener('input', fullUpdate);
        });

        // Header Click for Accordion
        const header = card.querySelector('.power-header');
        if (header) {
            header.style.cursor = 'pointer';
            header.addEventListener('click', (e) => {
                if (e.target.tagName !== 'INPUT' && !e.target.closest('.row-actions')) {
                    card.classList.toggle('collapsed');
                }
            });
        }

        // Button Listeners
        card.querySelector('.delete-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            card.remove();
            fullUpdate();
        });

        // Edit Button Listener
        const editBtn = card.querySelector('.edit-btn');
        if (editBtn) {
            editBtn.addEventListener('click', () => {
                if (card.dataset.state) {
                    try {
                        editingEquipCard = card;
                        openPowerBuilder(card, 'equipment');
                    } catch (e) {
                        console.error("Failed to parse equipment state", e);
                    }
                }
            });
        }

        elements.equipmentsList.appendChild(card);
        fullUpdate();
    }

    function addAttack(data = {}) {
        const template = document.getElementById('attack-template');
        if (!template) return;

        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.attack-card');

        // Fields
        const nameInput = card.querySelector('.attack-name');
        const bonusInput = card.querySelector('.attack-bonus');
        const damageInput = card.querySelector('.attack-damage');
        const resistInput = card.querySelector('.attack-resist');
        const descInput = card.querySelector('.attack-desc');
        const editBtn = card.querySelector('.edit-btn');
        const deleteBtn = card.querySelector('.delete-btn');

        if (data.name) nameInput.value = data.name;
        if (data.bonus !== undefined) bonusInput.value = data.bonus;
        if (data.damage) damageInput.value = data.damage;
        if (data.resist) resistInput.value = data.resist;
        if (data.desc) descInput.value = data.desc;

        // Listeners for persistence
        card.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', triggerAutosave);
        });

        // Edit
        editBtn.addEventListener('click', () => {
            editingAttackCard = card;
            openAttackBuilder({
                name: nameInput.value,
                bonus: bonusInput.value,
                damage: damageInput.value,
                resist: resistInput.value,
                desc: descInput.value
            });
        });

        // Delete
        deleteBtn.addEventListener('click', () => {
            card.remove();
            triggerAutosave();
        });

        elements.attacksList.appendChild(card);
        triggerAutosave();
    }

    // --- Attack Builder Logic ---
    const attackModal = {
        overlay: document.getElementById('attackBuilderModal'),
        name: document.getElementById('atb-name'),
        bonus: document.getElementById('atb-bonus'),
        damage: document.getElementById('atb-damage'),
        resist: document.getElementById('atb-resist'),
        desc: document.getElementById('atb-desc'),
        confirm: document.getElementById('atb-confirm'),
        cancel: document.getElementById('atb-cancel')
    };

    function openAttackBuilder(data = null) {
        if (!attackModal.overlay) return;

        if (data) {
            attackModal.name.value = data.name || '';
            attackModal.bonus.value = data.bonus || 0;
            attackModal.damage.value = data.damage || '';
            attackModal.resist.value = data.resist || '';
            attackModal.desc.value = data.desc || '';
            attackModal.confirm.textContent = "Atualizar Ataque";
        } else {
            attackModal.name.value = '';
            attackModal.bonus.value = 0;
            attackModal.damage.value = '';
            attackModal.resist.value = '';
            attackModal.desc.value = '';
            attackModal.confirm.textContent = "Adicionar Ataque";
        }

        attackModal.overlay.classList.add('active');
    }

    function closeAttackBuilder() {
        if (!attackModal.overlay) return;
        attackModal.overlay.classList.remove('active');
        editingAttackCard = null;
    }

    if (attackModal.cancel) {
        attackModal.cancel.addEventListener('click', closeAttackBuilder);
    }

    if (attackModal.confirm) {
        attackModal.confirm.addEventListener('click', () => {
            const name = attackModal.name.value.trim();
            if (!name) {
                alert('Por favor, insira um nome para o ataque.');
                return;
            }

            const data = {
                name: name,
                bonus: attackModal.bonus.value,
                damage: attackModal.damage.value,
                resist: attackModal.resist.value,
                desc: attackModal.desc.value
            };

            if (editingAttackCard) {
                editingAttackCard.querySelector('.attack-name').value = data.name;
                editingAttackCard.querySelector('.attack-bonus').value = data.bonus;
                editingAttackCard.querySelector('.attack-damage').value = data.damage;
                editingAttackCard.querySelector('.attack-resist').value = data.resist;
                editingAttackCard.querySelector('.attack-desc').value = data.desc;
                triggerAutosave();
            } else {
                addAttack(data);
            }

            closeAttackBuilder();
        });
    }

    if (elements.addAttackBtn) {
        elements.addAttackBtn.addEventListener('click', () => openAttackBuilder());
    }

    // --- Persistence ---

    function saveData() {
        const data = {
            meta: {
                heroName: elements.heroName.value,
                realName: elements.realName.value,
                powerLevel: elements.powerLevel.value,
                complications: elements.complications.value,
                // Bio Fields
                bioBg: document.getElementById('bio-bg')?.value || "",
                bioPers: document.getElementById('bio-pers')?.value || "",
                bioBonds: document.getElementById('bio-bonds')?.value || ""
            },
            stats: {},
            defenses: {},
            staticSkills: {}, // New object for static skills
            customSkills: [], // Renamed from skills
            advantages: [],
            powers: [],
            heroPoints: heroPoints
        };

        // Stats
        elements.abilities.forEach(input => {
            data.stats[input.dataset.stat] = input.value;
        });

        // Defenses
        elements.defenses.forEach(input => {
            data.defenses[input.dataset.def] = input.value;
        });

        // Toughness Extras
        const toughMisc = document.getElementById('def-tough-misc');
        if (toughMisc) {
            data.defenses['tough_misc'] = toughMisc.value;
        }

        // Static Skills
        document.querySelectorAll('.static-skill').forEach(row => {
            const key = row.dataset.key;
            data.staticSkills[key] = {
                ranks: row.querySelector('.skill-ranks').value,
                misc: row.querySelector('.skill-misc').value
            };
        });

        // Custom Skills
        document.querySelectorAll('#custom-skills-list .skill-row').forEach(row => {
            data.customSkills.push({
                name: row.dataset.skillName || '',
                ability: row.dataset.stat || 'int',
                ranks: row.querySelector('.skill-ranks').value,
                misc: row.querySelector('.skill-misc').value
            });
        });

        // Advantages
        document.querySelectorAll('.advantage-card').forEach(card => {
            data.advantages.push({
                name: card.querySelector('.adv-name').value,
                ranks: card.querySelector('.adv-ranks').value,
                desc: card.querySelector('.adv-desc').value
            });
        });

        // Powers
        document.querySelectorAll('.power-tab').forEach(tab => {
            const pData = {
                name: tab.dataset.name,
                desc: tab.dataset.desc,
                cost: tab.dataset.cost,
                rank: tab.dataset.rank // Persist Rank
            };
            if (tab.dataset.state) pData.state = JSON.parse(tab.dataset.state);
            data.powers.push(pData);
        });

        // Attacks
        data.attacks = [];
        document.querySelectorAll('#attacks-list .attack-card').forEach(card => {
            data.attacks.push({
                name: card.querySelector('.attack-name').value,
                bonus: card.querySelector('.attack-bonus').value,
                damage: card.querySelector('.attack-damage').value,
                resist: card.querySelector('.attack-resist').value,
                desc: card.querySelector('.attack-desc').value
            });
        });

        // Equipment
        data.equipment = [];
        document.querySelectorAll('#equipments-list .equipment-card').forEach(card => {
            const eData = {
                name: card.querySelector('.power-name').value,
                desc: card.querySelector('.power-desc').value,
                cost: card.querySelector('.power-cost').value
            };
            if (card.dataset.state) eData.state = JSON.parse(card.dataset.state);
            data.equipment.push(eData);
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

        // UI Feedback
        if (elements.saveStatus) {
            elements.saveStatus.textContent = "Salvo!";
            elements.saveStatus.style.opacity = 1;
            setTimeout(() => {
                elements.saveStatus.textContent = "Autosave ativo";
                elements.saveStatus.style.opacity = 0.5;
            }, 2000);
        }
    }

    function loadData(data = null) {
        if (!data) {
            const json = localStorage.getItem(STORAGE_KEY);
            if (json) {
                try {
                    data = JSON.parse(json);
                } catch (e) {
                    console.error("Error parsing save data", e);
                }
            }
        }

        if (!data) {
            // No default skills needed now as they are static.
            // Just update stats to ensure defaults are 0.
            updateDerivedStats();
            calculatePoints();
            return;
        }



        // Meta
        elements.heroName.value = data.meta.heroName || "";
        elements.realName.value = data.meta.realName || "";
        elements.powerLevel.value = data.meta.powerLevel || 10;
        elements.complications.value = data.meta.complications || "";

        // Bio (with checks for older saves)
        if (document.getElementById('bio-bg')) document.getElementById('bio-bg').value = data.meta.bioBg || "";
        if (document.getElementById('bio-pers')) document.getElementById('bio-pers').value = data.meta.bioPers || "";
        if (document.getElementById('bio-bonds')) document.getElementById('bio-bonds').value = data.meta.bioBonds || "";

        // Stats
        for (const [key, val] of Object.entries(data.stats || {})) {
            const input = document.querySelector(`.ability-input[data-stat="${key}"]`);
            if (input) input.value = val;
        }

        // Defenses
        for (const [key, val] of Object.entries(data.defenses || {})) {
            const input = document.querySelector(`.defense-input[data-def="${key}"]`);
            if (input) input.value = val;
        }

        // Toughness Extras
        const toughMisc = document.getElementById('def-tough-misc');
        if (toughMisc && data.defenses && data.defenses['tough_misc']) {
            toughMisc.value = data.defenses['tough_misc'];
        }

        // Static Skills
        for (const [key, val] of Object.entries(data.staticSkills || {})) {
            const row = document.querySelector(`.static-skill[data-key="${key}"]`);
            if (row) {
                row.querySelector('.skill-ranks').value = val.ranks || 0;
                row.querySelector('.skill-misc').value = val.misc || 0;
            }
        }

        // Custom Skills (new format)
        (data.customSkills || []).forEach(s => addSkill(s));

        // Backward compatibility for old 'skills' format
        (data.skills || []).forEach(s => addSkill(s));

        (data.advantages || []).forEach(a => {
            // Backwards compatibility for advantages without desc
            if (!a.desc) a.desc = "";
            addAdvantage(a);
        });
        (data.powers || []).forEach(p => addPower(p));
        (data.equipment || []).forEach(e => addEquipment(e));
        (data.attacks || []).forEach(a => addAttack(a));

        // Hero Points
        heroPoints = data.heroPoints !== undefined ? data.heroPoints : 1;
        const hpDisplay = document.getElementById('hero-points-display');
        if (hpDisplay) hpDisplay.textContent = heroPoints;

        fullUpdate();
    }

    // --- Hero Points logic ---
    const hpMinus = document.getElementById('hp-minus');
    const hpPlus = document.getElementById('hp-plus');
    const hpDisplay = document.getElementById('hero-points-display');

    if (hpMinus && hpPlus && hpDisplay) {
        hpMinus.addEventListener('click', () => {
            if (heroPoints > 0) {
                heroPoints--;
                hpDisplay.textContent = heroPoints;
                triggerAutosave();
            }
        });

        hpPlus.addEventListener('click', () => {
            heroPoints++;
            hpDisplay.textContent = heroPoints;
            triggerAutosave();
        });
    }

    function triggerAutosave() {
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(saveData, 1000);
    }

    function resetData() {
        if (confirm("Tem certeza que deseja apagar este personagem?")) {
            localStorage.removeItem(STORAGE_KEY);
            location.reload();
        }
    }

    // --- Power Builder Data ---
    const MNM_DATA = {
        EFFECTS: [
            {
                name: "Aflição",
                action: "Padrão",
                range: "Perto",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Você aflige o alvo com uma ou mais condições debilitantes.",
                fullDesc: "Você impõe uma ou mais condições debilitantes em um alvo com um ataque corpo-a-corpo. Você define as condições que causa a cada grau quando compra este poder. Condições não se acumulam (mas condições de graus mais altos substituem condições de graus mais baixos).\n\nVeja as condições possíveis para cada grau na tabela Teste de Salvamento de Aflições. O alvo resiste com suas defesas de Fortitude ou de Vontade (escolhida quando você adquire o efeito). A natureza e os descritores da aflição ficam a seu critério. Alguns exemplos são dados aqui, mas sinta-se livre para inventá-los você mesmo.\n\nO alvo de uma aflição faz um teste de salvamento no final de cada um de seus turnos para remover condições do primeiro e do segundo graus. Condições do terceiro grau exigem um minuto ou ajuda externa, como a perícia Tratamento ou o efeito Cura (CD 10 + graduação).",
                specificModifiers: [
                    { name: "Concentração", cost: 1, type: "extra", costType: "rank" },
                    { name: "Condição Extra", cost: 1, type: "extra", costType: "rank" },
                    { name: "Cumulativo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Dificuldade Aumentada", cost: 1, type: "extra", costType: "rank" },
                    { name: "Fatal", cost: 1, type: "extra", costType: "rank" },
                    { name: "Grau Superior", cost: 1, type: "extra", costType: "rank" },
                    { name: "Progressivo", cost: 2, type: "extra", costType: "rank" },
                    { name: "Resistência Alternativa", cost: 0, type: "extra", costType: "flat" },
                    { name: "Dificuldade Decrescente", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Grau Limitado", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Recuperação Instantânea", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Alongamento",
                action: "Livre", range: "Pessoal",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode esticar seu corpo e/ou membros.",
                fullDesc: "Você pode esticar seu corpo e/ou membros. Some sua graduação neste efeito ao seu tamanho normal para determinar o quão longe você consegue se esticar; para um humano de tamanho normal (graduação de tamanho –2) isso significa 4,5 metros com 1 graduação, 9 metros com 2 graduações, e assim por diante. Com 20 graduações em Alongamento, você pode se esticar 1.600 quilômetros!\n\nUma vez alongado, você pode fazer ataques corpo-a-corpo com seu novo alcance como uma ação padrão. Caso não possa perceber o seu alvo com precisão (você está se alongando ao redor de uma esquina, por exemplo), aplique as regras de camuflagem. Alongamento também permite que você se enrole num oponente, concedendo um bônus de +1 para testes de agarrar por graduação (limitado pelo NP). Voltar à sua forma normal é uma ação livre."
            },
            {
                name: "Ambiente",
                action: "Padrão",
                range: "Graduação",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode mudar o ambiente.",
                fullDesc: "Você pode mudar o ambiente: aumentar ou diminuir a temperatura, criar luz, fazer chover e assim por diante (veja O Ambiente no Capítulo 8: Ação & Aventura).\n\nSeu ambiente afeta um raio de 8 metros ao seu redor com 1 graduação. Cada graduação adicional amplia o raio em uma graduação de distância, para um alcance de mais ou menos 4.000 quilômetros com 20 graduações, o suficiente para alterar o ambiente em um continente inteiro!\n\nCada um dos efeitos a seguir é um efeito Ambiente separado. Caso tenha um, você pode adquirir outros como Efeitos Alternativos, mas só pode usar um de cada vez. Para manter múltiplos efeitos simultaneamente, some seus custos para o custo total do efeito por graduação ou aplique o modificador Seletivo.\n\nCALOR OU FRIO\nVocê pode aumentar ou diminuir a temperatura na área (escolha um). Por 1 ponto por graduação, você cria calor ou frio intenso; por 2 pontos por graduação, cria calor ou frio extremo.\n\nIMPEDIR MOVIMENTO\nVocê pode impedir movimento com ventos fortes, superfícies molhadas, gelo ou efeitos similares. Por 1 ponto por graduação, você reduz a velocidade de movimento através da área em 1 graduação; por 2 pontos por graduação, reduz em 2 graduações. Dependendo dos seus descritores, você também pode aplicar modificadores de circunstância em testes de Acrobacia ou Atletismo.\n\nLUZ\nVocê pode aumentar o nível de luminosidade na área, contra-atacando camuflagem por trevas (mas não outros tipos de camuflagem). Por 1 ponto por graduação, você cria luz suficiente para reduzir camuflagem total para parcial e parcial para nenhuma.\n\nPor 2 pontos por graduação, cria luz tão intensa quanto um dia ensolarado, eliminando toda camuflagem concedida por escuridão. Efeitos com o descritor trevas podem ser contra-atacados (veja Contra-Atacando Efeitos, página 93).\n\nVISIBILIDADE\nPor 1 ponto por graduação, você impõe uma penalidade de –2 em testes de Percepção. Por 2 pontos por graduação, impõe uma penalidade de –5. Para um obscurecimento mais significativo, use um efeito de Camuflagem com ataque de área (veja Camuflagem, neste capítulo).",
                specificModifiers: [
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" }
                ]
            },
            {
                name: "Camuflagem",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você ganha camuflagem contra um sentido específico.",
                fullDesc: "Você ganha camuflagem total contra um sentido específico, embora ainda seja detectável por outros sentidos (incluindo outros sentidos do mesmo tipo; assim, você pode ter camuflagem contra visão normal, mas não contra qualquer outro sentido visual). Cada graduação adicional concede camuflagem contra outro sentido; duas graduações concedem camuflagem contra um tipo inteiro de sentido.\n\nCamuflagem contra sentidos visuais custa o dobro (2 graduações para um sentido visual, 4 para todos os sentidos visuais). Assim, com Camuflagem 5, você pode ter camuflagem contra todos os sentidos visuais (4 graduações) e contra audição normal (1 graduação), por exemplo. Você não pode ter camuflagem contra os sentidos do tato, uma vez que isso exige ser intangível (veja o efeito Intangível).",
                specificModifiers: [
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Ataque", cost: 0, type: "extra", costType: "flat" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Limitada", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Mesclar", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Parcial", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Passiva", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Resistível", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Característica",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você recebe uma característica, como uma Vantagem, mas inata.",
                fullDesc: "Você tem uma característica menor — um efeito que concede uma habilidade útil de vez em quando — por graduação. Na prática, isto é uma versão da vantagem Benefício (veja página 81), mas um poder em vez de algo que provém de talento, treino ou origem social.\n\nFica a cargo do mestre que capacidades se qualificam como características. No geral, se algo não tiver efeito de jogo é apenas um descritor. Se tiver, é uma característica. Algumas características podem ter duração sustentada em vez de permanente sem mudança no custo.\n\nEXEMPLOS DE CARACTERÍSTICAS\nCompartimento Interno: você pode carregar parte de sua capacidade de carga dentro de seu corpo! Você tem uma bolsa ou compartimento de algum tipo, capaz de conter objetos com graduação de tamanho até 3 pontos menor que a sua própria (tamanho –5 para um humano de tamanho normal, com –2 graduações de tamanho).\n\nEfeito Especial: você tem um efeito especial, como uma rajada de vento que sobra no momento dramático certo, luz projetada sobre você de maneira ideal ou uma música-tema pessoal. O mestre pode conceder um bônus de +2 quando seu efeito especial puder impressionar as pessoas ou de alguma outra forma ajudá-lo.\n\nEstômago de Ferro: você pode comer qualquer coisa que não seja tóxica sem efeito negativo, não importa quão desagradável seja: alimentos muito mal temperados ou estragados, por exemplo.\n\nImitar: você pode imitar quase qualquer som que tenha escutado, o que lhe concede um bônus de +10 em testes de Enganação para convencer os outros de que os sons que você imita são reais.\n\nInércia Temporal: você está “ancorado” no contínuo espaço-tempo, o que o torna imune a mudanças na história. Você se recorda da versão “verdadeira” dos fatos, mesmo que mais ninguém se lembre deles.\n\nMudança Rápida: você pode trocar de roupa — como vestir e tirar seu uniforme — como uma ação livre.\n\nPelagem Isolante: você tem uma camada de pelagem que o protege de calor e frio intensos, concedendo imunidade a esses ambientes."
            },
            {
                name: "Característica Aumentada",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode melhorar uma característica.",
                fullDesc: "Você pode melhorar uma de suas características, escolhida quando compra este efeito. Enquanto este efeito estiver ativo, você aumenta a característica escolhida em sua graduação. Assim, por exemplo, Força Aumentada 5 aumenta sua Força em +5 enquanto estiver ativa. A característica aumentada ainda está sujeita aos limites do nível de poder.\n\nO custo por graduação de Característica Aumentada é igual ao custo por graduação da característica afetada. A diferença é que Característica Aumentada é um efeito de poder, em vez de uma característica natural e, como tal, pode ser combinada com esforço extra e outros efeitos.",
                specificModifiers: [
                    { name: "Característica Diminuída", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Limitada", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Compreender",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode compreender diferentes tipos de comunicação.",
                fullDesc: "Você compreende diferentes tipos de comunicação. Cada graduação neste efeito permite que você escolha uma das opções a seguir.\n\nANIMAIS\nVocê pode falar com ou compreender animais. Você pode fazer perguntas e receber respostas, mas os animais não são mais amistosos ou cooperativos que o normal. Além disso, animais desconfiados tendem a ser breves e evasivos, enquanto animais estúpidos fazem comentários vazios. Caso um animal seja amistoso, pode realizar algum favor ou serviço para você. Com 2 graduações, você pode tanto falar quanto compreender o “idioma” dos animais.\n\nESPÍRITOS\nVocê pode se comunicar com seres espirituais incorpóreos e normalmente invisíveis e inaudíveis, como fantasmas ou entidades extradimensionais, dependendo do cenário. Com 1 graduação você opera como um “médium”, sendo capaz de perceber os espíritos e relatar o que ouve e vê. Com 2 graduações você também é compreendido pelos habitantes do mundo espiritual. À escolha do mestre, este efeito pode se estender a mortos-vivos, demônios ou outras entidades sobrenaturais, dependendo do cenário.\n\nIDIOMAS\nVocê pode falar ou compreender o idioma de qualquer criatura inteligente. Este efeito não permite que você fale com criaturas que não tenham um idioma. Com 2 graduações você pode falar e compreender todos os idiomas. Com 3 graduações, qualquer um capaz de ouvir você pode compreender o que você diz, independente do idioma. Ser capaz de ler qualquer idioma que você compreenda exige 1 graduação adicional.\n\nMÁQUINAS\nVocê pode se comunicar com dispositivos eletrônicos, fazendo indagações e compreendendo suas respostas. Isso exige duas graduações de Compreender. A maioria está limitada por sua programação e periféricos em termos de o que “sabem”, e podem não ser capazes de responder certas perguntas com algo além de um “desconhecido” ou “não encontrado”. De acordo com o mestre, você pode usar a perícia Tecnologia como uma perícia de interação quando se comunica com máquinas.\n\nOBJETOS\nVocê pode se comunicar com objetos inanimados, concedendo-lhes a capacidade de falar com você ou simplesmente “lendo” impressões vindas deles. Isso exige duas graduações de Compreender. Objetos “sabem” apenas sobre eventos que os afetem diretamente ou que ocorram em sua área imediata. O mestre pode aplicar as diretrizes de Póscognição (veja página 121) a este efeito.\n\nPLANTAS\nVocê pode se comunicar com plantas, tanto as normais quando criaturas-planta. Isso exige duas graduações de Compreender. A consciência que uma planta tem de seus arredores é limitada, então ela pode não ser capaz de responder perguntas sobre eventos fora da área imediata.",
                specificModifiers: [
                    { name: "Tipo", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Comunicação",
                action: "Livre",
                range: "Graduação",
                duration: "Sustentado",
                cost: 4,
                type: "effect",
                shortDesc: "Você pode se comunicar utilizando outros meios além da voz.",
                fullDesc: "Você pode se comunicar usando um meio que não seja sua voz normal. Escolha um sentido como seu meio de Comunicação (veja a lista para exemplos). Você também pode usar um sentido especial (como neutrinos, grávitons, mensagens mágicas, e assim por diante) perceptível apenas a uma forma apropriada do efeito Detecção (veja Sentidos, neste capítulo), de acordo com o mestre.\n\nAuditiva: raio ultrasônico, “ventriloquismo”.\nOlfativa: feromônios ou marcadores químicos.\nMental: transmissão telepática, ligação telepática, mensagem mística.\nRádio: AM, FM, frequências de rádio de ondas curtas, micro-ondas.\nTátil: onda vibratória transportadora.\nVisual: ligação a laser ou de fibra ótica.\n\nSua graduação determina o alcance de sua Comunicação:\n\nSua Comunicação é instantânea, mas afeta apenas uma pessoa (é enviada a um único recipiente dentro do alcance). O recipiente deve ter um meio de receber sua transmissão (supersentidos ou um receptor de algum tipo; estar consciente é tudo o que é necessário para “receber” uma Comunicação Mental). Você pode receber uma Comunicação do seu mesmo tipo. O recipiente pode ignorar sua Comunicação, se quiser. A Comunicação é dependente de idioma; você e o alvo devem compartilhar de um mesmo idioma (veja Compreender para se comunicar independentemente de idiomas).\n\nAtivar este efeito é uma ação livre. Comunicar-se, no entanto, leva a quantidade de tempo normal. Você pode aplicar o modificador Rápido para acelerar as coisas, mas seu recipiente deve ser capaz de receber comunicação nessa velocidade.\n\nOutros indivíduos com sentidos aguçados capazes de detectar seu meio de Comunicação podem perceber suas transmissões com um teste de Percepção (CD 10 + sua graduação de Comunicação). O bisbilhoteiro deve estar dentro do seu alcance sensorial, ou do recipiente. Com dois graus de sucesso, ele pode compreender sua transmissão. Efeitos como Camuflagem que mirem seu meio de comunicação podem “interferir” em sua transmissão.",
                specificModifiers: [
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Dimensional", cost: 1, type: "extra", costType: "flat" },
                    { name: "Rápida", cost: 1, type: "extra", costType: "flat" },
                    { name: "Seletiva", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Dependente de Sentidos", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitada", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Controle da Sorte",
                action: "Reação",
                range: "Percepção",
                duration: "Instantâneo",
                cost: 3,
                type: "effect",
                shortDesc: "Você pode usar a sua sorte para afetar os outros.",
                fullDesc: "Você pode gastar pontos heróicos ou usos da vantagem Sorte para afetar os outros. Para cada graduação neste efeito, escolha uma das seguintes habilidades:\n• Você pode gastar pontos heróicos ou usos de Sorte em benefício de outros personagens, com os efeitos normais.\n• Você pode conceder seu ponto heróico ou uso de Sorte para os outros. Você só pode usar esta habilidade em um personagem uma vez por rodada, mas o alvo pode usar o(s) ponto(s) concedido(s) normalmente.\n• Você pode gastar um ponto heroico ou uso de Sorte para cancelar o uso de um ponto heróico ou da vantagem Sorte de outro personagem, ou para cancelar uma complicação imposta pelo mestre (neste caso, nenhum ponto heroico é concedido por ela).\n• Você pode gastar um ponto heróico ou uso de Sorte para forçar outra pessoa a refazer uma rolagem e ficar com o pior resultado. O alvo deste efeito pode gastar um ponto heróico ou uso de Sorte para evitá-lo.",
                specificModifiers: [
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sorte", cost: 1, type: "extra", costType: "rank" },
                    { name: "Ação", cost: -1, type: "flaw", costType: "flat" },
                    { name: "À Distância", cost: 1, type: "flaw", costType: "rank" },
                    { name: "Efeito Colateral", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Resistível", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Crescimento",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode aumentar seu tamanho.",
                fullDesc: "Você pode aumentar de tamanho temporariamente, ganhando Força e Vigor ao custo de se tornar um alvo maior, mais pesado, menos ágil e incapaz de manobrar através de espaços pequenos. Os modificadores de Crescimento são limitados pelo nível de poder. Cada graduação de Crescimento soma 1 graduação à sua Força, Vigor e massa (construtos somam à Resistência, caso não tenham Vigor).\n\nCada duas graduações de Crescimento somam +1 em Intimidação. Cada 8 graduações somam 1 à sua Velocidade. Cada graduação de Crescimento diminui 1 de seus testes de Furtividade. Cada 2 graduações (arredonde para cima) diminuem 1 de suas defesas Esquiva e Aparar. Cada 4 graduações aumentam seu tamanho em 1 (humanos normais começam com graduação de tamanho –2).\n\nAssim, com Crescimento 8, você tem +8 em Força e Vigor, +4 em intimidação, +1 na Velocidade, mas –8 na Furtividade, –4 na Esquiva e no Aparar, e sua graduação de tamanho é 0 (mais ou menos 8 metros de altura). Os aumentos em Força e Vigor também melhoram características relacionadas, como Dano de Força, Fortitude, e Resistência.",
                specificModifiers: [
                    { name: "Permanente", cost: -1, type: "extra", costType: "rank" }
                ]
            },
            {
                name: "Criar",
                action: "Padrão",
                range: "À Distância",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode criar objetos.",
                fullDesc: "Você pode formar objetos sólidos a partir do nada. Eles podem ser feitos de pedra, gelo, energia solidificada ou algum outro tipo de meio, dependendo dos descritores.\n\nVocê pode fazer qualquer forma geométrica simples ou objeto comum (como um cubo, esfera, domo, martelo, lente, disco, etc.). O mestre tem a palavra final se um objeto é complexo demais para este efeito. No geral, seus objetos não podem ter partes móveis mais complexas que uma dobradiça. Eles podem ser ocos ou maciços, opacos ou transparentes, e você escolhe quando usa o efeito, limitado por seus descritores e pelo julgamento do mestre\n\nVocê pode criar um objeto com uma graduação máxima de volume igual à sua graduação neste efeito e Resistência igual à sua graduação neste efeito. Objetos criados podem ser danificados ou quebrados como objetos comuns. Eles também desaparecem se você parar de mantê -los. Você pode reparar qualquer dano a um objeto criado à vontade, usando seu efeito de novo (em essência, “recriando” o objeto). Seus objetos criados são estacionários uma vez que você os tenha criado, embora outros efeitos possam movê-los. Assuma que um objeto criado ha graduação de massa igual à sua graduação de volume.\n\nOBJETOS CRIADOS, COBERTURA, E CAMUFLAGEM\nUm objeto criado pode conceder cobertura ou camuflagem (caso seja opaco) da mesma forma que um objeto comum. A cobertura concedida por um objeto criado pode bloquear ataques vindos de fora, mas também bloqueia ataques realizados de dentro. Ataques que acertem o objeto servindo de cobertura causam dano ao objeto normalmente (veja Danificando Objetos, página 183). Efeitos indiretos podem passar a cobertura concedida por um objeto criado da mesma forma que com qualquer outra cobertura (veja o modificador Indireto). O modificador Seletivo permite que você mude a cobertura e a camuflagem concedidas por seus objetos.\n\nPRENDENDO COM OBJETOS\nVocê pode prender um alvo dentro de um objeto oco e grande o suficiente (uma gaiola ou bolha, por exemplo). Isso exige tanto um teste de ataque contra a Esquiva do alvo quanto um teste de salvamento de Esquiva contra a graduação do efeito. Um personagem preso pode fugir do objeto normalmente. Outras condições impostas sobre o alvo que não sejam apenas prendê-lo exigem efeitos separados, como Aflições (veja Aflição, neste capítulo), que você pode querer adquirir como um Efeito Alternativo de Criar (veja Efeito Alternativo, neste capítulo).\n\nDERRUBANDO OBJETOS\nDerrubar um objeto criado sobre um alvo é tratado como um ataque com Efeito de Área baseado no tamanho do objeto (veja o extra Área no capítulo Poderes). O objeto causa dano igual à sua Resistência, e os alvos devem fazer um teste de esquiva para evitar o objeto. Um teste bem sucedido significa que o alvo não sofre dano (em vez de metade do dano, como sempre).\n\nEnquanto um objeto criado tem potencial para ser usado como uma arma improvisada, o efeito não pode criar ataques ou outros efeitos; você deve adquirir esses efeitos separadamente (talvez como Efeitos Alternativos).\n\nSUPORTANDO PESO\nCaso um objeto criado precise suportar algum peso — ele é criado como uma ponte ou para apoiar uma estrutura enfraquecida, por exemplo —, ele tem uma Força efetiva igual à sua graduação. Você pode usar um objeto criado como “apoio”, usando uma ação padrão e se concentrando, aumentando sua Força em 1 até o início da sua próxima rodada. Você também pode usar esforço extra para aumentar a Força de um objeto criado por uma rodada, e esses modificadores são cumulativos.",
                specificModifiers: [
                    { name: "Amarrar", cost: 1, type: "extra", costType: "rank" },
                    { name: "Contínuo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Estacionário", cost: 0, type: "extra", costType: "flat" },
                    { name: "Impenetrável", cost: 1, type: "extra", costType: "rank" },
                    { name: "Inato", cost: 1, type: "extra", costType: "flat" },
                    { name: "Móvel", cost: 1, type: "extra", costType: "rank" },
                    { name: "Mover Objeto", cost: 2, type: "extra", costType: "rank" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Permanente", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Proporcional", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Retroalimentação", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Cura",
                action: "Padrão",
                range: "Perto",
                duration: "Instantâneo",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode curar os outros.",
                fullDesc: "Você pode curar condições de Dano tocando um alvo e usando uma ação padrão para fazer um teste de Cura de CD 10. Cada grau de sucesso cura uma condição de Dano, começando com a pior. Caso o alvo esteja morrendo, o primeiro sucesso estabiliza o alvo, removendo a condição moribundo. Caso o teste de Cura falhe, você deve esperar um minuto ou usar esforço extra para tentar de novo.\n\nVocê também pode conceder a um alvo um bônus igual à sua graduação em Cura em um teste de salvamento contra efeitos com os descritores doença ou veneno. O bônus se aplica ao próximo salvamento do alvo contra o efeito.\n\nVocê pode usar Cura em si mesmo, desde que seja capaz de usar a ação padrão exigida. Cura não funciona em alvos incapazes de se recuperar sozinhos, como criaturas sem graduação de Vigor, nem em objetos inanimados.",
                specificModifiers: [
                    { name: "Ação", cost: 1, type: "extra", costType: "rank" },
                    { name: "À Distância", cost: 1, type: "extra", costType: "rank" },
                    { name: "Afeta Objetos", cost: 1, type: "extra", costType: "rank" },
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Energizante", cost: 1, type: "extra", costType: "rank" },
                    { name: "Estabilizar", cost: 1, type: "extra", costType: "flat" },
                    { name: "Percepção", cost: 2, type: "extra", costType: "rank" },
                    { name: "Persistente", cost: 1, type: "extra", costType: "flat" },
                    { name: "Ressurreição", cost: 1, type: "extra", costType: "flat" },
                    { name: "Restaurador", cost: 1, type: "extra", costType: "rank" },
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Empático", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Temporário", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Dano",
                action: "Padrão",
                range: "Perto",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode causar dano.",
                fullDesc: "Você pode causar dano em um alvo realizando um ataque corpo-a-corpo. A natureza exata do seu Dano fica à sua escolha, dependendo da aprovação do mestre. Pode ser qualquer coisa, de um soco poderoso ou garras afiadas a campos de energia. O alvo se defende com Resistência.\n\nAs penalidades para testes de Resistência são cumulativas, então um alvo que falhe em três salvamentos contra Dano sofre uma penalidade total de –3.\n\nCaso um alvo incapacitado falhe em um teste de salvamento contra Dano, sua condição muda para moribundo. Um alvo moribundo que falhe em um teste de salvamento contra Dano está morto.\n\nFORÇA E DANO\nForça concede um efeito de Dano “embutido”: a habilidade de bater em coisas! Você pode aplicar modificadores de efeito no Dano causado por sua Força, tornando-o em um efeito Penetrante ou até mesmo de Área! Você também pode ter Efeitos Alternativos para seu Dano de Força; veja o modificador Efeito Alternativo para detalhes. Como outros efeitos de Dano, o Dano de Força de um personagem tem alcance perto e duração instantânea como padrão.\n\nSe você quiser, um efeito Dano pode ser baseado em Força — algo como uma arma corpo-a-corpo —, o que permite que seu Dano de Força se some a ele. Você soma suas graduações de Força e Dano para determinar a graduação do ataque. Todos os modificadores aplicados ao seu Dano devem se aplicar à sua graduação de Força para seu bônus de dano se beneficiar deles. No entanto, qualquer decréscimo à sua Força reduz o total que você pode somar ao seu Dano, e Força negativa diminui o seu Dano!\n\nDa mesma forma, qualquer coisa que o impeça de exercer sua Força também o impede de usar efeitos de Dano baseados em Força. Se você não puder impulsionar seu punho, também não pode impulsionar uma espada. Por outro lado, uma lâmina laser causa o mesmo dano, mesmo que você não possa exercer toda a sua Força.\n\nCAUSANDO DANO A OBJETOS\nObjetos (alvos sem graduação de Vigor) sofrem dano de maneira parecida a outros alvos. Resultados como tonto e abatido não têm efeito prático em objetos inanimados, uma vez que eles não usam ações. Já construtos, que podem usar ações, ficam tontos e abatidos normalmente.\n\nObjetos inanimados são indefesos por definição e, assim, passíveis de ataques finais (veja Ataques Finais no Capítulo 8: Ação & Aventura): você pode escolher entre realizar um ataque como um teste de rotina ou como um teste de ataque normal, neste caso ganhando um acerto crítico caso acerte (bônus de +5 no efeito).\n\nAtacar um objeto segurado ou vestido por outro personagem é uma ação quebrar (veja Quebrar na seção Ações do Capítulo 8 para mais detalhes).\n\nCaso a intenção de um atacante seja entortar, quebrar ou destruir um objeto, então dois graus de falha no teste de Resistência resultam em entortar ou quebrar (como fazer um buraco ao socar um objeto), enquanto três graus ou mais de falha significam que o objeto é destruído (estilhaçado, feito em pedaços, etc.).\n\nExemplo: Lady Liberdade, resgatando pessoas de um incêndio, fica presa em meio a destroços que desabaram do teto. A jogadora decide abrir caminho por entre os destroços a socos. Uma vez que está buscando causar o máximo de dano possível, decide fazer um teste de ataque normal (em vez de um teste de rotina). Dado seu bônus de ataque, ela só vai errar se rolar 1 natural. O mestre decide que os tijolos, argamassa e as vigas pesadas têm uma Resistência 9 e faz um teste de Resistência, rolando 4, contra a CD 30 (o Dano de Lady Liberdade + 15). Um resultado de 13 são três graus de falha, então ela atravessa os destroços e limpa o caminho, levando as pessoas para segurança!\n\nOs valores de Resistência de alguns materiais comuns são mostrados abaixo. As graduações listadas são para uma espessura de poucos centímetros (graduação de distância –7) do material: aplique +1 cada vez que aumentar a espessura em uma graduação de distância, e –1 cada vez que diminuí-la. Assim, 50 centímetros de pedra (graduação de distância –4) têm Resistência 8. Equipamento tem Resistência baseada no material de que é feito. Dispositivos têm Resistência igual ao total de pontos do dispositivo divididos por 5 (arredondados para baixo, mínimo 1).\n\nRECUPERAÇÃO\nAlvos vivos removem uma condição de dano por minuto de descanso, começando pela pior condição e voltando. Assim, um personagem ferido se recupera de estar incapacitado, então abatido, tonto e, finalmente, remove a penalidade de Resistência de –1.\n\nOs efeitos Cura e Recuperação podem acelerar esse processo. Ferimentos duradouros ou mais sérios são tratados como complicações (veja Ferimentos Duradouros na seção Recuperação do Capítulo 8).\n\nObjetos, que não têm Vigor, não se recuperam de dano. A menos que tenham um efeito como Regeneração, precisam ser consertados (veja a perícia Tecnologia).",
                specificModifiers: [
                    { name: "Penetrante", cost: 1, type: "extra", costType: "flat" },
                    { name: "Incurável", cost: 1, type: "extra", costType: "flat" },
                    { name: "Sem Nocaute", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Pujança (Strength-based)", cost: 0, type: "extra", costType: "flat" }
                ]
            },
            {
                name: "Deflexão",
                action: "Padrão",
                range: "À Distância",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode defender os outros e a si mesmo.",
                fullDesc: "Você pode defender ativamente outros personagens além de si mesmo, defletindo ou desviando ataques contra eles feitos à distância, e pode ser capaz de defender mais eficientemente a si mesmo, dependendo de sua graduação. Veja a ação Defender-se no Capítulo 8: Ação & Aventura para detalhes. Você usa sua graduação de Deflexão no lugar de uma defesa ativa. Você ainda soma 10 a uma rolagem do dado de Deflexão cujo resultado seja 10 ou menos, para uma rolagem mínima de 11.\n\nOs modificadores de Deflexão são limitados pelo nível de poder. Como um ataque à distância, se você Defletir à distância média, sofre uma penalidade de circunstância de –2 no teste. À longa distância, você sofre uma penalidade de circunstância de –5. O alcance é medido a partir de você até o alvo do ataque que você está defletindo.\n\nComo a ação defletir, Deflexão não funciona contra efeitos de área ou contra ataques à distância baseados em percepção, nem contra ataques mirando defesas que não sejam Esquiva ou Aparar.",
                specificModifiers: [
                    { name: "Ação", cost: 1, type: "extra", costType: "rank" },
                    { name: "Redirecionar", cost: 1, type: "extra", costType: "flat" },
                    { name: "Reflexão", cost: 1, type: "extra", costType: "rank" }
                ]
            },
            {
                name: "Encolhimento",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode diminuir de tamanho.",
                fullDesc: "Você pode diminuir de tamanho temporariamente, tornando-se menor e mais difícil de ver — e acertar — ao custo de perder Força e velocidade. Cada 4 graduações de Encolhimento reduzem sua graduação de tamanho em 1 (humanos normais têm graduação de tamanho –2).\n\nCada redução de tamanho diminui sua Força em 1, e cada duas reduções de tamanho diminuem sua graduação de velocidade terrestre em 1. Some sua graduação de Encolhimento como um bônus em Furtividade e metade de sua graduação de Encolhimento (arredondada para baixo) como um bônus em suas defesas ativas, e como uma penalidade em Intimidar. Os modificadores de Encolhimento são limitados pelo nível de poder.\n\nAssim, com Encolhimento 12, você tem graduação de tamanho –5 (25 centímetros de altura), bônus de +6 nas defesas ativas e de +12 em Furtividade, e penalidade de –3 na Força, –1 na velocidade e –6 em Intimidação.",
                specificModifiers: [
                    { name: "Atômico", cost: 1, type: "extra", costType: "flat" },
                    { name: "Força Normal", cost: 1, type: "extra", costType: "rank" }
                ]
            },
            {
                name: "Enfraquecer",
                action: "Padrão",
                range: "Perto",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode diminuir as características de outros.",
                fullDesc: "Você pode diminuir temporariamente uma das características do alvo, escolhida quando este efeito é adquirido. Você deve tocar o alvo, fazendo um ataque corpo-a-corpo.\n\nOs pontos perdidos retornam na razão de 1 por rodada no final de cada turno do alvo. Objetos inanimados não recuperam Resistência enfraquecida; eles devem ser consertados. Os objetos podem ou não recuperar outras características enfraquecidas, de acordo com o mestre, e dependendo dos descritores do efeito.\n\nENFRAQUECENDO HABILIDADES\nHabilidades enfraquecidas para abaixo de –5 se tornam debilitadas. Não é possível enfraquecer uma habilidade além disso (qualquer uso posterior de Enfraquecer não tem efeito).\n\nENFRAQUECENDO DISPOSITIVOS\nEnfraquecer com Afeta Objetos e o(s) descritor(es) certo(s) pode diminuir as características concedidas por um dispositivo (veja a falha Removível, neste capítulo, e o Capítulo 7: Apetrechos & Equipamentos). Por exemplo, Enfraquecer Magia poderia drenar os poderes de um dispositivo mágico (além dos próprios poderes mágicos de um alvo), assim como Enfraquecer Eletricidade poderia afetar um dispositivo elétrico. Isso também se aplica a equipamento, embora equipamento tenda a ter menos características para serem enfraquecidas. O mestre deve se sentir livre para proibir efeitos de Enfraquecer que não fazem sentido. Por exemplo, só porque um efeito de Enfraquecer Dano é possível, não quer dizer que um personagem deveria ser capaz de fazer com que armas de fogo causassem menos dano!",
                specificModifiers: [
                    { name: "Afeta Objetos", cost: 1, type: "extra", costType: "rank" },
                    { name: "Amplo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Concentração", cost: 1, type: "extra", costType: "rank" },
                    { name: "Incurável", cost: 1, type: "extra", costType: "flat" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Progressivo", cost: 2, type: "extra", costType: "rank" },
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Simultâneo", cost: 1, type: "extra", costType: "rank" }
                ]
            },
            {
                name: "Escavação",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode criar caminhos no solo.",
                fullDesc: "Você pode escavar através do solo. Você se move através de terra e da areia a uma graduação de velocidade igual à sua graduação de Escavação –5. Então, com Escavação 8, você pode se mover através do chão com graduação de velocidade 3 (mais ou menos 30 km/h).\n\nEscavar através de barro duro ou de terra compacta reduz a velocidade em uma graduação. Escavar através de rocha sólida reduz a velocidade em duas graduações. O túnel que você deixa pode ser permanente ou desabar atrás de você imediatamente (você escolhe quando começa a escavar um novo túnel).\n\nPerceba que Escavação é diferente do efeito de Movimento Permear, que permite que você passe através de um obstáculo como o chão à sua velocidade normal sem perturbá-lo (veja Movimento para detalhes).",
                specificModifiers: [
                    { name: "À Distância", cost: 1, type: "extra", costType: "rank" },
                    { name: "Penetrante", cost: 1, type: "extra", costType: "flat" },
                    { name: "Limitado", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Ilusão",
                action: "Padrão",
                range: "Percepção",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode enganar os sentidos de outros.",
                fullDesc: "Você pode controlar os sentidos de outras pessoas para criar impressões falsas. Isso pode variar de imagens a sons e cheiros falsos, ou até mesmo impressões mentais ou de radar. Suas ilusões afetam um número de tipos de sentido igual ao custo por graduação do efeito: um tipo de sentido para custo de 1 ponto por graduação, dois tipos de sentido para custo de 2 pontos por graduação e assim por diante.\n\nPor 5 pontos por graduação, você afeta todos os tipos de sentido. Sentidos visuais contam como dois tipos de sentido. Sua graduação determina o quão convincente é sua ilusão, incluindo a CD para o salvamento de Intuição (10 + graduação).\n\nTAMANHO DAS ILUSÕES\nSua ilusão ocupa uma área com graduação máxima de volume igual à sua graduação no efeito. Para aumentar o tamanho da ilusão, aplique o extra Área; cada aplicação aumenta a área coberta por sua ilusão em 1 graduação.\n\nEFEITOS ILUSÓRIOS\nIlusões não têm substância e não podem afetar o mundo real. Assim, elas não podem iluminar, aquecer, alimentar, ou ter qualquer efeito parecido (embora possam passar a sensação dessas coisas). Da mesma forma, uma parede ilusória só consegue impedir que as pessoas atravessem uma área enquanto elas acreditarem que a parede é real, e uma ponte ou chão ilusórios são revelados como falsos assim que alguém pise neles... e caia!\n\nSOBREPUJANDO ILUSÕES\nPersonagens que encontrem uma ilusão não podem fazer testes para reconhecê-la como tal até que interajam com ela de alguma forma. Um teste de Intuição contra uma ilusão (CD 10 + graduação de Ilusão) a revela como falsa. Um teste que falhe significa que o personagem não nota nada estranho. Um personagem diante de uma prova clara de que uma ilusão não é real não precisa de teste. Sentidos com o efeito contra-ataca Ilusão (veja Sentidos) detectam ilusões imediatamente. Caso um dos presentes consiga descobrir a verdade sobre uma ilusão e comunicar esse fato para os outros, eles ganham outro teste de Intuição com um bônus de circunstância +5. Outras circunstâncias podem conceder modificadores adicionais para o teste de Intuição para sobrepujar uma ilusão.\n\nMANTENDO ILUSÕES\nManter uma ilusão estática (que não se move ou interage) é uma ação livre. Manter uma ilusão ativa (como uma criatura em combate) exige uma ação padrão por rodada.",
                specificModifiers: [
                    { name: "Independente", cost: 1, type: "extra", costType: "rank" },
                    { name: "Seletiva", cost: 1, type: "extra", costType: "rank" },
                    { name: "À Distância", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitada a Um Alvo", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Resistível", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Retroalimentação", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Imortalidade",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 2,
                type: "effect",
                shortDesc: "Você se torna imortal.",
                fullDesc: "Você pode se recuperar da morte! Caso sua condição se torne morto, você pode retornar à vida depois de um tempo. Subtraia sua graduação em Imortalidade da graduação de tempo de 19 (um mês) para determinar quanto tempo leva. Assim, Imortalidade 11, por exemplo, retorna você à vida em 30 minutos (19 – 11 = graduação de tempo 8).\nCom 20 graduações, você retorna à vida no início de cada rodada de ação! Quando ressuscita, todas as suas condições de dano são removidas, mas você também perde todos os pontos heroicos acumulados.",
                specificModifiers: [
                    { name: "Limitada", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Imunidade",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você se torna imune a certos efeitos.",
                fullDesc: "Você é imune a certos efeitos, sendo bem-sucedido automaticamente em testes de salvamento contra eles. Você designa graduações de Imunidade a vários efeitos para ganhar imunidade a eles (com efeitos mais extensos exigindo mais graduações). As graduações designadas são permanentes. A seguir estão alguns exemplos\n\n1 graduação: envelhecimento, doença, veneno, uma condição ambiental (frio, calor, pressão alta, radiação, ou vácuo), um tipo de sufocamento (respirar normalmente debaixo d’água ou em uma atmosfera alienígena, por exemplo), inanição e sede, necessidade de dormir ou um descritor raro de poder.\n\n2 graduações: acertos críticos, sufocamento (você nunca precisa respirar) ou um descritor incomum de poder (como químico, gravidade, necromântico, etc.).\n\n5 graduações: efeitos de alteração, efeitos de Aflição sensorial, efeitos de emoção, armadilha (agarrar, cordas), efeitos de fatiga, perícias de interação ou um efeito específico de Dano (como munição, fogo, frio, eletricidade, queda, magia, radiação, sônico, etc.).\n\n10 graduações: um descritor comum de poder (como fogo, frio, eletricidade, radiação, ou descritores ligados ao clima, por exemplo), suporte vital (inclui imunidade à doença, a veneno, a todas as condições ambientais, sufocamento, inanição e sede).\n\n20 graduações: um descritor de poder comum (esmagamento ou energia, por exemplo).\n\n30 graduações: todos os efeitos resistidos por Fortitude, todos os efeitos resistidos por Vontade.\n\n80 graduações: todos os efeitos resistidos por Resistência (o equivalente a 40 graduações de Resistência Impenetrável).\n\nGRAUS DE IMUNIDADE\nAlguns efeitos de Imunidade são uma questão de grau. Por exemplo, “imunidade ao frio” pode variar de efeitos ambientais de frio (descritos em O Ambiente) a dano por frio, à imunidade completa a todos os efeitos com o descritor “frio”. O primeiro exige apenas 1 graduação, e não concede salvamento a outros tipos de efeito de frio. O segundo exige 5 graduações e concede apenas imunidade a efeitos de Dano por frio. O terceiro exige 10 graduações e concede imunidade completa a todos os efeitos com o descritor “frio”, sejam eles quais forem.",
                specificModifiers: [
                    { name: "À Distância", cost: 1, type: "extra", costType: "rank" },
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Redirecionar", cost: 1, type: "extra", costType: "flat" },
                    { name: "Reflexão", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sustentado", cost: 0, type: "extra", costType: "flat" },
                    { name: "Limitado à metade do Efeito", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Intangibilidade",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 5,
                type: "effect",
                shortDesc: "Você se torna intangível, incapaz de ser tocado.",
                fullDesc: "Você pode assumir uma forma menos sólida. Você pode alternar entre a forma normal e a Intangível uma vez por rodada, como uma ação livre. Por padrão sua forma tangível é sua forma “normal”, mas o mestre pode permitir que você faça de sua forma Intangível sua forma “normal”; nesse caso, permanecer sólido tem duração sustentada para você! Intangível oferece quatro graus de efeito. Você não ganha a habilidade de assumir formas Intangíveis de graduação menor em graduações mais altas, mas pode comprar as formas de graduação menores como um Efeito Alternativo de uma graduação mais alta.\n\n1 GRADUAÇÃO - FLUIDA\nVocê se torna uma massa fluida. Você pode fluir através de qualquer tipo de abertura, por baixo ou ao redor de portas, através de canos e buracos de fechadura, e assim por diante. Você não pode passar através de nada que seja impermeável ou hermeticamente fechado. Você pode fluir automaticamente para fora de qualquer impedimento — como uma armadilha ou de alguém agarrando — que não seja hermeticamente fechado. Assim, você não pode fluir para fora de uma bolha que o cubra por completo, mas qualquer coisa que o cubra menos do que isso não pode prendê-lo. Você pode usar toda a sua Força normal e pode empurrar ou carregar objetos, embora sua destreza manual possa estar limitada (de acordo com o mestre).\n\nUm personagem fluido pode tentar pegar uma pessoa ou objeto em queda, amortecendo a queda com sua forma flexível. Isso exige uma ação de movimento, e reduz o dano da queda pelo seu bônus de Resistência (que representa sua flexibilidade, neste caso). Tanto você quanto o personagem em queda devem fazer salvamentos contra o dano restante. Formas intangíveis de graduações mais altas — que não têm Força física — não podem tentar isso.\n\n2 GRADUAÇÕES - GASOSA\nVocê se torna uma nuvem de gás ou partículas finas. Você não tem Força efetiva, mas tem Imunidade a Dano Físico. Ataques de energia e de área ainda o afetam. Você pode fluir através de qualquer abertura que não seja hermeticamente fechada.\n\n3 GRADUAÇÕES - ENERGÉTICA\nVocê se torna energia coesa. Você não tem Força efetiva, mas tem Imunidade a Dano Físico. Ataques de energia (que não sejam da energia que constitui sua forma, contra a qual é Imune) ainda o afetam. Você pode passar através de objetos sólidos permeáveis ao seu tipo de energia, mas barreiras resistentes de energia, como escudos pesados ou campos de força, bloqueiam seu movimento.\n\n4 GRADUAÇÕES - INTANGÍVEL\nVocê se torna um fantasma. Você pode passar por matéria sólida à sua velocidade normal e tem Imunidade a Dano Físico e de Energia. Efeitos sensoriais (que não sejam tá teis) e aqueles mirando sua Vontade ainda funcionam em você, assim como efeitos com o modificador Afeta Intangível. Escolha um outro efeito ou descritor razoavelmente comum que funciona em você enquanto está intangível. Você não tem Força efetiva e não pode afetar o mundo físico, exceto com efeitos com o modificador Afeta Intangível. Seus efeitos sensoriais funcionam normalmente.\n\nA menos que tenha Imunidade a Sufocamento, você deve prender a respiração quando passa por um objeto sólido, e pode sufocar. Caso reverta à sua forma sólida por qualquer motivo dentro de um objeto sólido, você sofre dano igual à Resistência do objeto, resistido por sua Fortitude. Caso não seja incapacitado, é imediatamente ejetado do objeto para o espaço aberto mais próximo. Caso seja incapacitado, fica preso dentro do objeto e sua condição piora para moribundo na rodada seguinte (fazendo com que seja muito difícil para qualquer ajuda alcançá-lo)\n\nDESCRITORES INTANGÍVEIS\nNote que os nomes das graduações (fluido, gasoso, etc.) são na prática descritores para os diferentes efeitos de Intangibilidade. Um personagem com Intangibilidade 1 pode esticar o corpo com uma forma de borracha em vez de uma forma líquida, por exemplo, enquanto outro com Intangível 2 poderia se transformar em uma nuvem de insetos em vez de uma nuvem de gás.",
                specificModifiers: [
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Afeta Tangível", cost: 1, type: "extra", costType: "flat" },
                    { name: "Ataque", cost: 0, type: "extra", costType: "flat" },
                    { name: "Contínuo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Inato", cost: 1, type: "extra", costType: "flat" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Progressivo", cost: 2, type: "extra", costType: "rank" },
                    { name: "Reação", cost: 3, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Força Ausente", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Permanente", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Invocar",
                action: "Padrão",
                range: "Perto",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode invocar outras criaturas.",
                fullDesc: "Você pode chamar outra criatura — um capanga — para ajudá-lo. Essa criatura é criada como um personagem independente com (graduação neste efeito x 15) pontos de poder. O capanga possui nível de poder igual à graduação de Invocar e não pode ter seus próprios capangas.\n\nVocê pode invocar seu capanga como uma ação padrão; ele aparece no espaço aberto mais próximo ao seu lado. O capanga age na sua iniciativa a partir da rodada seguinte. Capangas invocados são tontos, tendo apenas uma ação padrão por rodada. Direcionar um capanga para fazer algo é uma ação de movimento, e capangas fazem o que lhes é ordenado até que a tarefa esteja completada.\n\nVocê sempre tem o mesmo capanga a menos que aplique o modificador Tipo Variável. Seu capanga tem uma atitude prestativa em relação a você e faz seu melhor para ajudá-lo e para obedecer seus comandos.\n\nCapangas incapacitados desaparecem. Eles se recuperam normalmente e você não pode invocar um capanga incapacitado até que ele esteja recuperado. Seus capangas invocados também desaparecem caso seu efeito não seja mantido ou caso seja contra-atacado ou nulificado. Para mais sobre Capangas, veja a página 186.\n\nINVOCAR E DESCRITORES\nAlguns poderes podem parecer Invocação, trazendo capangas para fazer coisas para o personagem, mas na verdade são mais bem representados por outros efeitos. Por exemplo, um xamã capaz de “invocar” espíritos para realizar tarefas mágicas. Invocando um espírito do vento, o xamã pode atacar um inimigo com uma Aflição que “rouba” seu fôlego. O espírito do vento é um capanga? Tecnicamente, não. Uma vez que o espírito não pode fazer qualquer outra coisa além de criar o efeito Aflição, não pode ser atacado e não pode interagir com outros, é na prática apenas um efeito com um descritor diferente. O mesmo é verdadeiro para um personagem capaz de invocar um “capanga” que age como escudo, concedendo os efeitos Deflexão ou Proteção, mas nada além disso. Pense bem se um efeito desejado por um jogador precisa mesmo de Invocar ou não, ou se o “capanga” em questão é apenas um descritor para outro efeito! Neste caso, o efeito Invocar não é necessário.",
                specificModifiers: [
                    { name: "Ativo", cost: 1, type: "extra", costType: "flat" },
                    { name: "Capangas Múltiplos", cost: 2, type: "extra", costType: "flat" },
                    { name: "Controlado", cost: 1, type: "extra", costType: "flat" },
                    { name: "Elo Mental", cost: 1, type: "extra", costType: "flat" },
                    { name: "Heróico", cost: 2, type: "extra", costType: "flat" },
                    { name: "Horda", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sacrifício", cost: 1, type: "extra", costType: "flat" },
                    { name: "Tipo Variável", cost: 1, type: "extra", costType: "rank" },
                    { name: "Atitude", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Resistível", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Leitura Mental",
                action: "Padrão",
                range: "Percepção",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode ler a mente dos outros.",
                fullDesc: "Você pode ler a mente de outro personagem. Para usar Leitura Mental, faça um teste de efeito oposto por um teste de Vontade do alvo. O grau de sucesso determina o grau de contato.\n\nCaso perca o teste oposto, você não pode ler a mente do alvo. Com dois ou mais graus de falha, qualquer tentativa extra na mesma cena exige esforço extra (veja Esforço Extra). Caso deseje um grau maior de contato, você deve usar outra ação padrão e fazer um novo teste oposto.\n\nO alvo pode fazer um novo teste de Vontade (CD 10 + graduação de Leitura Mental) no final de cada turno para afastá-lo de sua mente; sucesso encerra o efeito.\n\nLEITURA MENTAL E ENGANAÇÃO\nCaso você possa interagir com seu alvo, um teste bem sucedido de Enganação contra um teste de Intuição do alvo faz com que ele pense conscientemente em uma informação que você esteja procurando, como uma senha ou nome, o que permite que você pesque-a da mente do alvo pelos seus pensamentos superficiais.",
                specificModifiers: [
                    { name: "Cumulativo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Ligação Sensorial", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sem Esforço", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "À Distância", cost: 1, type: "flaw", costType: "rank" },
                    { name: "Dependente de Sentido", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado pelo Idioma", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Limitado pelas Emoções", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado pela Ligação Sensorial", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado a Pensamentos Superficiais", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Perto", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Retroalimentação", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Membros Extras",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você recebe membros extras.",
                fullDesc: "Você tem membros manipuladores extras, como braços, tentáculos ou até mesmo cabelo ou cauda preênseis. Cada graduação neste efeito concede um membro extra.\n\nMembros extras não permitem que você realize ações adicionais na rodada, embora possam conceder os benefícios da vantagem Agarrar Aprimorado — agarrando com um de seus membros e deixando os outros livres. Todos os membros adicionais são considerados “inábeis”. Caso você tenha a vantagem Benefício (Ambidestria), não sofre penalidades sobre nenhum de seus membros.\n\nCaso você use todos os seus membros em uma tentativa de agarrar (em vez de usar a opção de deixar alguns deles livres), ganha um bônus de +1 por graduação em Membros Extras, até um limite de +5, da mesma forma que em um teste de equipe (ver página 15).",
                specificModifiers: [
                    { name: "Contínuo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Projeção", cost: 1, type: "extra", costType: "flat" },
                    { name: "Sustentado", cost: 0, type: "extra", costType: "flat" },
                    { name: "Distração", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Morfar",
                action: "Padrão",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 5,
                type: "effect",
                shortDesc: "VocÊ pode assumir uma forma diferente.",
                fullDesc: "Você pode alterar sua aparência. Suas características não mudam; sua nova forma é uma mudança meramente cosmética. Você ganha um bônus de +20 em testes de Enganação para se disfarçar como a forma assumida (veja as diretrizes para Disfarçar-se em Enganação).\n\nSua graduação em Morfar determina que forma(s) você pode assumir: com 1 graduação você pode assumir uma única outra aparência. Com 2 graduações você pode assumir qualquer forma de um grupo restrito, como pessoas de mais ou menos mesmo tamanho e sexo, um tipo de animal, como pássaros ou répteis, e assim por diante. Com 3 graduações você pode assumir qualquer forma de um grupo amplo, como humanoides, animais, máquinas, e assim por diante. Com 4 graduações você pode assumir qualquer forma com a mesma massa que a sua.\n\nPara a habilidade de mudar de tamanho além de alterar a aparência, veja os efeitos Crescimento e Encolhimento. Para pegar outras características das formas assumidas, veja o extra Metamorfo, a seguir, ou o efeito Variável, mais adiante neste capítulo.",
                specificModifiers: [
                    { name: "Ataque", cost: 0, type: "extra", costType: "flat" },
                    { name: "Metamorfo", cost: 1, type: "extra", costType: "flat" },
                    { name: "Resistível", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Mover Objetos",
                action: "Padrão",
                range: "À Distância",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode mover objetos sem tocar neles.",
                fullDesc: "Você pode mover objetos sem tocar neles. Mover Objeto não tem ação/reação; um objeto em movimento não pode arrastar o personagem movendo-o, por exemplo. Este efeito também não pode ser considerado “contato físico” ou “toque” para efeitos que assim o exijam.\n\nSua Força efetiva para erguer e mover objetos com este efeito é igual à sua graduação. Usando uma ação de movimento para se concentrar, você pode aumentá-la em +1, alterando a duração do efeito para Concentração. Isso é em adição a usar esforço extra para aumentar sua graduação.\n\nEste efeito pode mover objetos, mas não pode realizar tarefas de manipulação fina (como desfazer um nó, escrever, manipular controles, etc.).\n\nMover Objeto não pode causar dano de forma direta; você não pode “socar” ou “esmagar” objetos com ele. Você pode usá-lo para arremessar objetos (objetos arremessados baseiam seu dano na graduação de poder como se fosse sua graduação de Força) e para agarrar, derrubar e desarmar.",
                specificModifiers: [
                    { name: "Arma Improvisada", cost: 1, type: "extra", costType: "flat" },
                    { name: "Maestria em Arremesso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Contínuo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Dano", cost: 1, type: "extra", costType: "flat" },
                    { name: "Percepção", cost: 1, type: "extra", costType: "rank" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Concentração", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Direção Limitada", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitação Material", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Perto", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Movimento",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode se movimentar de maneiras diferentes.",
                fullDesc: "Você tem uma forma especial de movimento. Para cada graduação neste efeito, escolha uma das opções abaixo.\n\nADAPTAÇÃO AO AMBIENTE\nVocê á adaptado a um ambiente específico, como subaquático, gravidade zero e assim por diante (veja Ameaças Ambientais, página 179). Você não sofre circunstâncias desfavoráveis nem penalidades ao movimento associadas com o ambiente em questão, movendo-se e agindo normalmente. Você ainda é afetado por ameaças ambientais como sufocamento e exposição (você precisa do efeito Imunidade para ignorar essas coisas).\n\nANDAR NA ÁGUA\nVocê pode ficar em pé e se mover à sua graduação de velocidade terrestre sobre a superfície da água, areia movediça e outros líquidos sem afundar. Caso caia por qualquer razão, você afunda normalmente. Com 2 graduações neste efeito, também fica caído na superfície líquida sem afundar; você só afunda caso assim escolha.\n\nBALANÇAR-SE\nVocê pode se balançar pelo ar à sua graduação de velocidade terrestre normal, usando uma linha providenciada por você mesmo ou disponível (galhos de árvores ou cipós, linhas de telefone ou de energia elétrica, etc.).\n\nDESLIZAR\nVocê pode se mover enquanto caído com sua velocidade terrestre normal. Você não sofre penalidades de circunstância para atacar enquanto caído.\n\nESCALAR PAREDES\nVocê pode escalar paredes e tetos à sua graduação de velocidade terrestre –1 sem necessidade de um teste de Atletismo. No entanto, você ainda fica vulnerável quando escala. Com mais uma graduação você escala à sua velocidade total e não fica vulnerável quando escala.\n\nESTABILIDADE\nVocê é melhor em lidar com obstáculos e obstruções. Reduza a penalidade de velocidade por mover-se através de obstáculos em 1 por graduação neste efeito.\n\nMOVIMENTO DIMENSIONAL\nVocê pode se mover de uma dimensão para outra com uma ação de movimento. Com 1 graduação, pode se mover entre sua dimensão natal e uma outra. Com 2 graduações, pode se mover entre qualquer dimensão de um grupo relacionado (dimensões místicas, dimensões alienígenas, etc.). Com 3 graduações, pode viajar para qualquer dimensão. Você pode carregar até 30 kg (graduação de massa 0) com você quando viaja no tempo. Caso aplique o modificador Aumentar Massa, pode carregar massa adicional até seu modificador de graduação.\n\nPERMEAR\nVocê pode atravessar objetos sólidos. Com 1 graduação, se move à sua graduação de velocidade –2 através de qualquer objeto físico. Com 2 graduações, se move à sua velocidade –1 e, com 3 graduações, se move à sua velocidade normal. Você não consegue respirar quando dentro de um objeto sólido, então precisa prender o fôlego (ou ter Imunidade a Sufocamento). Você também não consegue ver dentro de objetos sólidos, então precisa de Sentidos que Penetrem Camuflagem para saber para onde está indo.\n\nPermear normalmente é Limitado a um tipo de substância como terra, gelo ou metal. Permear não concede proteção contra ataques, embora você possa ganhar cobertura quando dentro de um objeto (veja Cobertura, página 186). Para a habilidade de permitir que coisas (incluindo ataques) passem através de você, veja o efeito Intangível.\n\nQUEDA SEGURA\nVocê pode cair de qualquer distância sem se ferir, desde que seja capaz de agir. Você também pode parar sua queda a qualquer momento desde que haja algo em que se segurar (como uma borda, mastro, galho, etc.). Caso tenha o poder Escalar Paredes, qualquer superfície que você possa escalar serve como algo em que se segurar.\n\nQueda Segura pode ser Limitada a apenas quando você estiver próximo de uma superfície (como a lateral de um prédio); assume-se que você esteja usando a superfície para ajudá-lo a diminuir a velocidade de sua queda.\n\nSEM RASTROS\nVocê não deixa rastros e não pode ser rastreado através de sentidos visuais (embora ainda possa ser rastreado através do faro ou de outros meios). Você pode atravessar areia ou neve sem deixar pegadas, e tem camuflagem total contra sentido sísmico. Cada graduação adicional torna você imune a rastreamento contra outro tipo de sentido.\n\nVIAGEM ESPACIAL\nVocê pode viajar mais rápido que a velocidade da luz através do vácuo do espaço (mas não dentro da atmosfera planetária). Com 1 graduação você pode viajar para outros planetas no sistema solar. Com 2 graduações, pode viajar para outros sistemas estelares, enquanto que com 3 graduações, pode visitar sistemas estelares distantes, talvez até outras galáxias! Este efeito não concede proteção contra os rigores do espaço (para isso, veja o efeito Imunidade, neste mesmo capítulo).\n\nVIAGEM TEMPORAL\nVocê pode se mover através do tempo! Com 1 graduação, pode se mover entre o presente e outro ponto fixo no tempo (como 100 anos no passado, ou 1.000 anos no futuro). Com 2 graduações, pode se mover a qualquer ponto no passado ou a qualquer ponto no futuro (mas não os dois). Com 3 graduações, pode viajar para qualquer ponto no tempo. Alcançar linhas de tempo alternativas ou mundos paralelos exige pelo menos 2 graduações de Viagem Dimensional Você pode carregar até 30 kg (graduação de massa 0) com você quando viaja no tempo. Caso aplique o modificador Aumentar Massa, pode carregar massa adicional até seu modificador de graduação."
            },
            {
                name: "Nadar",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você nada rápido.",
                fullDesc: "Você nada rápido. Você tem uma velocidade aquática igual à sua graduação em Natação –2, sujeita as regras normais para nadar (veja a perícia Atletismo). Você pode fazer testes de Atletismo para nadar como testes de rotina. Este poder não permite que você respire embaixo da água (para isso, veja Imunidade, na página 109)."
            },
            {
                name: "Nulificar",
                action: "Padrão",
                range: "À Distância",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Torne outros poderes inefetivos.",
                fullDesc: "Nulificar pode contra-atacar efeitos específicos de um descritor específico, como efeitos de fogo, efeitos mágicos, efeitos mentais, e assim por diante (veja Contra- -Atacando Efeitos, no início deste capítulo). Você pode contra-atacar um efeito do descritor escolhido por uso de Nulificar. Você não pode nulificar efeitos inatos (veja o modificador Inato, neste capítulo).\n\nFaça um ataque à distância para acertar o alvo. Então, faça um teste de sua graduação em Nulificar oposto pela graduação do efeito alvo ou a defesa de Vontade do alvo, o que for maior. Caso esteja mirando o alvo de um efeito em vez do usuário do efeito, faça um teste de sua graduação em Nulificar oposto pela graduação do efeito. Caso você vença, o efeito alvo é desligado, embora o usuário possa reativá-lo normalmente. Caso você perca, não Nulifica o efeito. Com dois ou mais graus de falha, tentar de novo contra o mesmo alvo na mesma cena exige esforço extra.",
                specificModifiers: [
                    { name: "Afeta Intangível", cost: 1, type: "extra", costType: "flat" },
                    { name: "Aleatório", cost: 1, type: "extra", costType: "flat" },
                    { name: "Amplo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Concentração", cost: 1, type: "extra", costType: "rank" },
                    { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
                    { name: "Resistência Alternativa", cost: 0, type: "extra", costType: "flat" },
                    { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sem Esforço", cost: 1, type: "extra", costType: "rank" },
                    { name: "Simultâneo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sustentado", cost: 1, type: "extra", costType: "rank" },
                    { name: "Efeito Colateral", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Proteção",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você se torna mais resistente.",
                fullDesc: "Este efeito o protege de dano, fornecendo +1 de Resistência por graduação. Assim, Proteção 4 fornece +4 de Resistência.",
                specificModifiers: [
                    { name: "Sustentado", cost: 0, type: "flaw", costType: "flat" }
                ]
            },
            {
                name: "Rapidez",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você se torna mais rápido.",
                fullDesc: "Você pode realizar tarefas de rotina rápido — qualquer coisa que possa ser feita com um teste de rotina (veja Testes de Rotina no Capítulo 1: O Básico) —, talvez até muito rápido. Diminua sua graduação de efeito da graduação de tempo normal para realizar uma tarefa para determinar quanto tempo você leva para realizá-la. Assim, por exemplo, caso você tenha Rapidez 7, um teste de rotina que normalmente leva uma hora (graduação de tempo 9), leva para você apenas (9 – 7 = graduação de tempo 2) 30 segundos. Testes que não sejam de rotina não são afetados por Rapidez, assim como a velocidade de movimento também não é.\n\nCaso você possa realizar uma tarefa em menos de um segundo (graduação de tempo –2), o mestre pode escolher tratar a tarefa como uma ação livre para você (embora o mestre ainda possa limitar o número de ações livres que você pode realizar em um turno, como sempre).",
                specificModifiers: [
                    { name: "Limitado a Uma Tarefa", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado a Um Tipo", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Regeneração",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você possuí regeneração melhorada.",
                fullDesc: "Você se recupera rápido de dano. A cada minuto, remova uma quantidade de penalidades em testes de Resistência devido a dano igual à sua graduação em Regeneração. Espalhe esta recuperação igualmente pelas 10 rodadas que compõem um minuto. Assim, com Regeneração 5, você remove uma penalidade em Resistência a cada duas rodadas; com Regeneração 10, remove uma penalidade por rodada, e assim por diante. Você então recupera outras condições de dano igual à sua graduação de Regeneração a cada minuto, começando com a mais severa.\n\nREGENERANDO VIGOR AUSENTE\nPersonagens sem Vigor não se curam normalmente (veja Habilidades Ausentes no Capítulo 3: Habilidades), mas Regeneração resolve isso. Um personagem sem Vigor, mas com Regeneração 1, se recupera à razão normal; graduações adicionais de Regeneração aceleram a razão de recuperação.",
                specificModifiers: [
                    { name: "Persistente", cost: 1, type: "extra", costType: "flat" },
                    { name: "Fonte", cost: -1, type: "flaw", costType: "flat" }
                ]
            },
            {
                name: "Salto",
                action: "Livre",
                range: "Pessoal",
                duration: "Instantâneo",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode saltar grandes alturas.",
                fullDesc: "Você pode dar saltos prodigiosos, muito mais longos do que até mesmo um atleta olímpico é capaz. A graduação de distância que você pode cobrir com um único salto parado é igual à sua graduação Salto de menos 2: assim, 4m metros com 1 graduação, 8 metros com 2 graduações, até 2 mil quilômetros com 20 graduações! Você não sofre dano por aterrissar depois de um salto, desde que esteja dentro da sua distância máxima.\n\nA graduação máxima de velocidade de seu salto é 7 (mais ou menos 500 quilômetros por hora), então, saltos de 1.000 quilômetros (17 graduações de distância) levam graduação de tempo 10 (17 – 7, ou duas horas) de tempo no ar! Por causa disso, saltadores podem escolher fazer “pulos” de apenas alguns quilômetros, que os deixam no ar por mais ou menos um minuto, para controlar melhor sua direção.",
                specificModifiers: [
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Exige Teste de Acrobacia", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Poder Total", cost: -1, type: "flaw", costType: "flat" }
                ]
            },
            {
                name: "Sentido Remoto",
                action: "Livre",
                range: "Graduação",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode deslocar seus sentidos.",
                fullDesc: "Você pode deslocar um ou mais de seus sentidos para longe, percebendo como se estivesse no local, a até 16 metros de distância. Cada graduação adicional aumenta o alcance em uma graduação de distância, então 2 graduações são 30 metros, 3 graduações são 60 metros, e assim por diante. Sentido Remoto se sobrepõe a seus sentidos normais enquanto você o estiver usando. Alvos observados via Sentido Remoto podem “sentí-lo” com um teste de Intuição (CD 10 + graduação). Você pode fazer testes de Percepção usando seus sentidos deslocados, usando a ação normal para fazê-lo. Para vistoriar uma área maior em busca de alguém ou de alguma coisa, use as diretrizes de busca de dados na descrição da perícia Investigação.\n\nSentido Remoto custa 1 ponto por graduação para um tipo de sentido, 2 pontos para dois tipos, 3 pontos para três tipos, 4 pontos para quatro tipos e 5 pontos por graduação para todos os tipos de sentido. Sentidos visuais custam como dois tipos de sentido (assim, Sentido Remoto visual custa 2 pontos por graduação).\n\nVocê pode usar efeitos sensoriais de percepção à distância via Sentido Remoto caso seu efeito se aplique aos seus tipos de sentido e um sentido acurado (normalmente a visão). Efeitos sensoriais mirados no ponto para o qual você deslocou seus sentidos afetam você normalmente.\n\nUma vez que Sentido Remoto se sobrepõe aos seus sentidos normais, você fica vulnerável (à metade de suas defesas ativas normais) enquanto o usa, já que fica menos consciente dos seus arredores imediatos.",
                specificModifiers: [
                    { name: "Dimensional", cost: 1, type: "extra", costType: "flat" },
                    { name: "Não Condutor", cost: 1, type: "extra", costType: "flat" },
                    { name: "Simultânea", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Dependente de Sentido", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Meio", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Perceptível", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Retroalimentação", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Sentidos",
                action: "Nenhuma",
                range: "Pessoal",
                duration: "Permanente",
                cost: 1,
                type: "effect",
                shortDesc: "Você possuí sentidos melhores.",
                fullDesc: "Seus sentidos são melhores, ou você tem sentidos adicionais além dos cinco básicos. Pegue graduações em Sentidos para ter os efeitos abaixo. Alguns efeitos exigem mais de uma graduação, como apresentado na descrição. Por exemplo, se tiver Sentidos 5, você pode tener visão no escuro (2 graduações), senso de direção (1 graduação), senso de distância (1 graduação) e ultra-audição (1 graduação), ou qualquer outra combinação que some 5 graduações.\n\nComo todos os efeitos sensoriais, Sentidos usa os tipos de sentidos da página 121 como descritores.\n\nACURADO 2 OU 4 GRADUAÇÕES\nUm sentido acurado pode apontar a localização exata de algo. Você pode usar um sentido acurado para mirar algo em combate. Sentidos visuais e táteis são normalmente acurados para humanos. Custa 2 graduações para um sentido, 4 para o tipo de sentido inteiro.\n\nÀ DISTÂNCIA 1 GRADUAÇÃO\nVocê pode usar um sentido que normalmente não tem alcance (como o paladar ou o tato para humanos) para fazer testes de Percepção à distância, com o modificador normal de –1 para cada 3 metros. Isso pode aumentar com o efeito Estender Sentido.\n\nAGUÇADO 1-2 GRADUAÇÕES\nVocê pode sentir detalhes finos de qualquer coisa que possa detectar com um sentido específico, o que permite que você distinga e identifique diferentes alvos. Sentidos visuais e auditivos normalmente são aguçados para humanos. Custa 1 graduação para um sentido, 2 para um tipo inteiro de sentido.\n\nANALÍTICO 1-2 GRADUAÇÕES\nAlem até mesmo de aguçado, você pode perceber detalhes específicos de qualquer coisa que possa detectar com um sentido analítico, como a composição química, a massa ou as dimensões exatas, a frequência de sons e o comprimento de onda de energia, e assim por diante. Você só pode aplicar este efeito a um sentido aguçado. Sentidos normais não são analíticos. Custa 1 graduação para um sentido, 2 para um tipo inteiro de sentido\n\nCONTRA-ATACA CAMUFLAGEM 2 GRADUAÇÕES\nUm tipo de sentido com esta característica ignora o efeito Camuflagem de um descritor específico; você percebe o alvo do efeito normalmente, como se a Camuflagem não estivesse lá. Por exemplo, se você tiver visão que Contra-Ataca Invisibilidade, seres invisíveis serão visíveis para você. Com 5 graduações, o tipo de sentido ignora todos os efeitos de Camuflagem, independente do descritor. Alvos com cobertura parecem levemente “longe” para você, o suficiente para saber que eles têm cobertura contra os outros. Esta característica não afeta camuflagem concedida por objetos opacos; para tanto, veja Penetra Camuflagem.\n\nCONTRA-ATACA ILUSÃO 2 GRADUAÇÕES\nUm tipo de sentido com esta característica ignora o efeito Ilusão; você é automaticamente bem-sucedido em seu teste de salvamento contra a ilusão caso ela afete seu tipo de sentido, percebendo que ela não é real.\n\nDETECÇÃO 1 ou 2 GRADUAÇÕES\nVocê pode sentir um item ou efeito específico através do toque com um teste de Percepção. Detecção não tem alcance e indica apenas a presença ou ausência de algo (não sendo aguçado nem acurado). Escolha o tipo de sentido sua Detecção (normalmente mental). Com 2 graduações, você pode detectar coisas à distância (com o modificador normal de –1 no teste de Percepção para cada 3 metros).\n\nELO DE COMUNICAÇÃO 1 GRADUAÇÃO\nVocê tem um elo com um indivíduo específico, escolhido quando compra esta opção, que também precisa ter esta habilidade. Vocês dois podem se comunicar a qualquer distância como em um uso do efeito Comunicação. Escolha um tipo de sentido como meio de comunicação; mental é comum para elos empáticos ou psíquicos. Caso você aplique o modificador Dimensional ao seu Elo de Comunicação, ele também se estende para outras dimensões (veja Dimensional, em Modificadores de Poder).\n\nESTENDIDO 1 GRADUAÇÃO\nVocê tem um sentido que opera a um alcance maior que o normal. Seu alcance com o sentido — a distância usada para determinar penalidades ao seu teste de Percepção — é aumentada em um fator de 10. Cada vez que você aplica esta opção, seu alcance aumenta em um fator adicional de 10, então 1 graduação significa que você sofre –1 nos testes de Percepção para cada 30 metros, 2 graduações sofrem –1 para cada 300 metros, e assim por diante. Um sentido estendido pode ser limitado por condições como o horizonte e barreiras físicas entre você e seu alvo, a menos que também tenha Penetra Camuflagem.\n\nINFRAVISÃO 1 GRADUAÇÃO\nVocê pode ver na porção infravermelha do espectro, o que permite que você enxergue padrões de calor. A escuridão não concede camuflagem para objetos com temperaturas diferentes de seus arredores. Caso tenha o efeito rastrear, você pode rastrear criaturas quentes pelas finas trilhas de calor que deixam para trás. O mestre é o árbitro final de por quanto tempo a trilha permanece visível.\n\nPENETRA CAMUFLAGEM 4 GRADUAÇÕES\nUm sentido com esta característica não é afetado por camuflagem de obstáculos (em vez de efeitos de Camuflagem). Visão que Penetra Camuflagem enxerga através de objetos opacos, audição que Penetra Camuflagem não é afetada por isolamento acústico e assim por diante.\n\nPERCEPÇÃO 1 ou 2 GRADUAÇÕES\nVocê pode sentir o uso de um descritor específico com um teste de Percepção (CD 10, com –1 no teste para cada 3 metros de distância). Exemplos incluem Percepção Cósmica, Percepção Mental, Percepção Divina, Percepção Magnética e assim por diante. Percepção normalmente é um sentido mental, mas você pode escolher outro. Você também pode aplicar outros efeitos de Sentido à sua Percepção. Percepção conta como um “sentido exótico” para notar efeitos com a primeira graduação do modificador Sutil.\n\nPÓSCOGNIÇÃO 4 GRADUAÇÕES\nSeus sentidos se estendem ao passado, o que permite que você perceba eventos que já aconteceram. Você pode fazer testes de Percepção para captar informações passadas em uma área ou com um alvo. O mestre define a CD para esses testes baseado em quão obscura ou distante a informação está no passado, a partir de CD 15 (para uma visão vaga que pode ou não ser acurada) até CD 30 (para conhecimento quase completo de um evento passado específico, como se você o tivesse presenciado). Seus sentidos normais, no presente, não funcionam enquanto você está usando Póscognição; sua consciência está focada no passado. Suas visões póscognitivas duram enquanto você se concentra. A Póscognição não se aplica a efeitos sensoriais como Leitura Mental ou a outras habilidades que exijam interação. A Póscognição pode ser limitada a eventos passados ou a suas “vidas passadas” ou ancestrais, o que reduz o custo para 2 graduações.\n\nPRECOGNIÇÃO 4 GRADUAÇÕES\nSeus sentidos se estendem ao futuro, o que permite que você perceba eventos que podem acontecer. Suas visões précognitivas representam futuros possíveis. Caso as circunstâncias mudem, a visão pode não acontecer. Quando você usa esta habilidade, o mestre escolhe qual informação contar. Suas visões podem ser obscuras e crípticas, abertas à interpretação. O mestre pode exigir testes de Percepção para que você compreenda informações específicas, com CD entre 15 e 30 ou mais. O mestre também pode ativar sua Precognição para fornecer informação como um gancho de aventura. Seus sentidos normais, no presente, não funcionam enquanto você está usando Precognição; sua consciência está focada no futuro. Suas visões précognitivas duram enquanto você se concentra. A Precognição não se aplica a efeitos sensoriais como Leitura Mental ou a outras habilidades que exijam interação.\n\nRÁDIO 1 GRADUAÇÃO\nVocê pode “ouvir” frequências de rádio, incluindo faixas AM, FM, de televisão, celular e assim por diante. Isso permite que você pegue Rádio Comunicação (veja o efeito Comunicação). Este é o sentido básico para o tipo de sentido de rádio. É à distância, radial e acurado como padrão.\n\nRADIAL 1 ou 2 GRADUAÇÕES\nVocê pode fazer testes de Percepção com um sentido radial para qualquer ponto ao seu redor. Alvos atrás de você não podem usar Furtividade para esconder-se de você sem outra camuflagem. Sentidos auditivos, olfativos e táteis são radiais para humanos. Custa 1 graduação para um sentido e 2 graduações para um tipo de sentido.\n\nRÁPIDO 1 GRADUAÇÃO\nVocê pode captar informação de um sentido mais rápido que o normal: cada graduação aumenta sua velocidade de percepção em um fator de 10 (x10, x100, etc.) com um único sentido; dobre o custo para um tipo de sentido inteiro. Você pode usar visão rápida para leitura dinâmica, para captar um tremeluzir entre os frames de um filme, para assistir replays na velocidade rápida, etc.\n\nRASTREAR 1 GRADUAÇÃO\nVocê pode seguir trilhas e rastros usando um sentido específico. A CD básica para seguir uma trilha é 10, modificada pelas circunstâncias, como o mestre achar adequado. Você se move à sua graduação de velocidade –1 enquanto rastreia. Com 2 graduações, você pode se mover à sua velocidade normal total enquanto rastreia.\n\nSENTIDO DE DIREÇÃO 1 GRADUAÇÃO\nVocê sempre sabe para que lado fica o norte e pode refazer seus passos através de qualquer lugar em que já tenha estado.\n\nSENTIDO DE DISTÂNCIA 1 GRADUAÇÃO\nVocê consegue julgar distâncias automaticamente e com precisão.\n\nSENTIDO DE PERIGO 1 GRADUAÇÃO\nQuando você normalmente ficaria surpreendido em combate, faça um teste de Percepção (CD 10): um grau de sucesso significa que você não fica surpreendido, mas não pode agir durante a rodada de surpresa, enquanto dois ou mais graus de sucesso significam que você não fica surpreendido e pode agir durante a rodada de surpresa (caso haja uma). Falha significa que você é surpreendido (embora, caso tenha Esquiva Fabulosa, você não fique vulnerável). O mestre pode aumentar a CD do teste de Sentido de Perigo em algumas circunstâncias. Escolha um tipo de sentido para seu Sentido de Perigo. Efeitos sensoriais que miram seu sentido também afetam sua habilidade Sentido de Perigo e podem “cegá-la”.\n\nSENTIDO DE TEMPO 1 GRADUAÇÃO\nVocê sempre sabe que horas são e pode contar o tempo como se tivesse um cronômetro acurado.\n\nULTRA-AUDIÇÃO 1 GRADUAÇÃO\nVocê pode ouvir sons muito altos e de frequência muito baixa, como apitos para cães ou sinais ultrassônicos, incluindo aqueles usados por alguns controles remotos.\n\nULTRAVISÃO 1 GRADUAÇÃO\nVocê enxerga a luz ultravioleta, o que permite que você enxergue normalmente à noite com a luz das estrelas ou outra fonte de luz UV.\n\nVISÃO MICROSCÓPICA 1 a 4 GRADUAÇÕES\nVocê enxerga coisas extremamente pequenas. Você pode fazer testes de Percepção para enxergar coisas muito pequenas nas proximidades. Custa 1 graduação pra objetos do tamanho de poeira, 2 graduações para coisas do tamanho de células, 3 graduações para DNA e moléculas complexas, 4 graduações para coisas do tamanho de átomos. O mestre pode exigir testes da perícia Especialidade para você compreender e interpretar o que vê.\n\nVISÃO NA PENUMBRA 1 GRADUAÇÃO\nVocê ignora penalidades de circunstância a testes de Percepção devido a baixas condições de luminosidade, desde que não esteja completamente escuro.\n\nVISÃO NO ESCURO 2 GRADUAÇÕES\nVocê enxerga na escuridão total como se fosse dia normal; a escuridão não concede camuflagem contra a sua visão. Em essência, isso é o mesmo que Contra-Ataca Camuflagem (Escuridão).",
                specificModifiers: [
                    { name: "À Distância", cost: 1, type: "extra", costType: "rank" },
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Área", cost: 1, type: "extra", costType: "rank" },
                    { name: "Dimensional", cost: 1, type: "extra", costType: "flat" },
                    { name: "Inato", cost: 1, type: "extra", costType: "flat" },
                    { name: "Inconstante", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Perceptível", cost: -1, type: "flaw", costType: "flat" }
                ]
            },
            {
                name: "Teleporte",
                action: "Movimento",
                range: "Graduação",
                duration: "Instantâneo",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode se mover entre lugares instantaneamente.",
                fullDesc: "Você pode se mover instantaneamente de um lugar para outro sem atravessar a distância entre os dois pontos. Você pode teleportar a si mesmo e até 30 kg (graduação de massa 0) de massa adicional a uma graduação de distância igual à sua graduação nesse efeito como uma ação de movimento. Passageiros resistentes podem fazer um teste de salvamento para evitar serem levados com você.\n\nVocê só pode se teleportar para lugares que possa sentir com precisão ou que conheça especialmente bem (de acordo com o mestre). Você mantém sua posição e velocidade relativas quando se teleporta. Então, se estiver caindo quando se teleporta, você continua caindo à mesma velocidade quando chegar ao seu destino.\n\nTeleporte foi pensado para ser usado em um planeta ou ao redor dele. Para coisas como viajar para planetas ou estrelas distantes, aplique o efeito Viagem Espacial de Movimento como um “hiper salto” ou poder semelhante.",
                specificModifiers: [
                    { name: "Acurado", cost: 1, type: "extra", costType: "rank" },
                    { name: "Estendido", cost: 1, type: "extra", costType: "rank" },
                    { name: "Fácil", cost: 1, type: "extra", costType: "rank" },
                    { name: "Giro", cost: 1, type: "extra", costType: "flat" },
                    { name: "Massa Aumentada", cost: 1, type: "extra", costType: "flat" },
                    { name: "Mudar a Direção", cost: 1, type: "extra", costType: "flat" },
                    { name: "Mudar a Velocidade", cost: 1, type: "extra", costType: "flat" },
                    { name: "Portal", cost: 2, type: "extra", costType: "rank" },
                    { name: "Limitado a Estendido", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Médio", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Transformar",
                action: "Padrão",
                range: "Perto",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode transformar objetos em outros.",
                fullDesc: "Você pode transformar objetos em outros objetos, alterando sua forma ou composição material no processo. Você deve tocar o objeto escolhido, o que exige um teste de ataque corpo-a-corpo caso o objeto esteja sendo segurado ou vestido por outro personagem.\n\nO que você pode transformar afeta o custo por graduação.\n\n2 pontos: transforme uma coisa ou substância em outra coisa ou substância, como metal em madeira, ferro em vidro, objetos quebrados em objetos consertados, etc.\n\n3 pontos: transforme um grupo amplo de coisas em uma única coisa (qualquer metal em ouro, por exemplo) ou uma única coisa em qualquer coisa de um grupo amplo (um tipo de metal, como chumbo, em outro qualquer outro metal, água em outros líquidos e assim por diante).\n\n4 pontos: transforme um grupo amplo de alvos em um grupo amplo de resultados (sólidos em outros sólidos, por exemplo).\n\n5 pontos: transforme qualquer coisa em qualquer outra coisa.\n\nObjetos inanimados não fazem testes de salvamento e são transformados automaticamente, desde que você possa afetar sua massa total. Você pode transformar (graduação de Transformação –6) graduações de massa, então Transformação 1 pode afetar até 1 kg (graduação de massa –5), então 2 kg com graduação 2, e assim por diante, até graduação 20, que afeta 500 toneladas de uma vez só.\n\nA transformação dura como um efeito sustentado. Quando você parar de mantê-la, o alvo reverte ao normal. Transformação Contínua é irreversível, exceto ao usar outro efeito de Transformação para transformar o alvo de volta em sua forma anterior. Transformar os dispositivos ou equipamento de alguém exige mirá-los primeiro: os personagens podem fazer testes de Esquiva para itens que estejam segurando ou vestindo, com um bônus de +5 para itens portáteis e objetos de tamanho semelhante.\n\nAssim, transformar uma arma portátil como uma pistola exige um teste de ataque e permite que o usuário faça um teste de Esquiva com um bônus de +5. Mirar uma armadura vestida exige um teste de ataque e permite que o usuário faça um teste de Esquiva (sem bônus, por se tratar de um item grande)."
            },
            {
                name: "Variável",
                action: "Padrão",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 7,
                type: "effect",
                shortDesc: "Você pode ter efeitos variáveis.",
                fullDesc: "Você pode ganhar ou usar virtualmente qualquer efeito do tipo e descritor apropriados! Um efeito Variável lhe concede (graduação x 5) pontos de poder que você pode alocar em diferentes efeitos. Use uma ação em seu turno e escolha onde alocar seus pontos de poder Variáveis. É uma boa ideia ter um “menu” de pontos pré-prontos para acelerar esse processo durante o jogo.\n\nOs efeitos que você ganha estão sujeitos aos limites de nível de poder e da série. Você não pode, por exemplo, adquirir Característica Aumentada como um efeito Variável para melhorar uma característica além do limite de nível de poder, nem para adquirir efeitos ou descritores específicos que o mestre baniu da série. O mestre tem a palavra final se um uso específico de um efeito Variável é apropriado e pode vetar suas alocações, caso necessário. Você também deve colocar descritores em seu efeito variável, limitando seu escopo.\n\nPor exemplo, um efeito Variável que imita as características dos outros está limitado pelas características que o(s) alvo(s) possua(m); um efeito variável que lhe conceda características adequadas a diferentes formas está limitado pela(s) forma(s) que você assume; um efeito Variável que conceda adaptações está limitado pelo estímulo para o qual se adapta, e assim por diante. Este descritor não reduz o custo do efeito a menos que seja especialmente estrito ou limitante, e o mestre é o árbitro final do que constitui um descritor adequado, e que descritores são limitados o suficiente para se qualificar para uma falha Limitado.\n\nA alocação de seus pontos Variáveis é sustentada, então caso você pare de manter seu efeito Variável por qualquer razão, seus pontos alocados “zeram” de volta a um estado “nulo”: você perde todas as características temporárias e deve usar a ação necessária para realocar seus pontos Variáveis de novo no seu turno para recuperá-los. Pontos em um efeito Variável Contínuo permanecem onde você determinou sem manutenção, a menos que o efeito Variável em si seja contra-atacada ou nulificada. Efeitos Variáveis não podem ter duração permanente por definição.",
                specificModifiers: [
                    { name: "Ação", cost: 1, type: "extra", costType: "rank" },
                    { name: "À Distância", cost: 1, type: "extra", costType: "rank" },
                    { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
                    { name: "Percepção", cost: 1, type: "extra", costType: "rank" },
                    { name: "Lento", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Limitado", cost: -1, type: "flaw", costType: "rank" }
                ]
            },
            {
                name: "Velocidade",
                action: "Livre",
                range: "Pessoal", duration: "Sustentado",
                cost: 1,
                type: "effect",
                shortDesc: "Você pode se mover muito rápido.",
                fullDesc: "Você pode se mover mais rápido que o normal. Você tem uma graduação de velocidade terrestre igual à sua graduação neste efeito. Isso também melhora todas as formas de movimento baseadas na velocidade terrestre.",
            },
            {
                name: "Voo",
                action: "Livre",
                range: "Pessoal",
                duration: "Sustentado",
                cost: 2,
                type: "effect",
                shortDesc: "Você pode voar ou flutuar.",
                fullDesc: "Você pode voar, incluindo flutuar em um mesmo lugar. Você tem uma graduação de velocidade de voo igual à sua graduação neste efeito.",
                specificModifiers: [
                    { name: "Aquático", cost: 1, type: "extra", costType: "flat" },
                    { name: "Contínuo", cost: 1, type: "extra", costType: "rank" },
                    { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
                    { name: "Asas", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Concentração", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Distração", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Levitação", cost: -1, type: "flaw", costType: "rank" },
                    { name: "Planar", cost: -1, type: "flaw", costType: "flat" },
                    { name: "Plataforma", cost: -1, type: "flaw", costType: "rank" }
                ]
            }
        ],
        EXTRAS: [
            { name: "Acurado", cost: 1, type: "extra", costType: "flat" },
            { name: "Afeta Corpóreo", cost: 1, type: "extra", costType: "flat" },
            { name: "Afeta Intangível", cost: 1, type: "extra", costType: "flat" },
            { name: "Afeta Objetos", cost: 1, type: "extra", costType: "rank" },
            { name: "Afeta Outros", cost: 1, type: "extra", costType: "rank" },
            { name: "Alcance", cost: 1, type: "extra", costType: "flat" },
            { name: "Alcance Estendido", cost: 1, type: "extra", costType: "flat" },
            { name: "Área", cost: 1, type: "extra", costType: "rank" },
            { name: "Ataque", cost: 0, type: "extra", costType: "rank" }, // Special
            { name: "Aumentar Massa", cost: 1, type: "extra", costType: "flat" },
            { name: "Característica", cost: 1, type: "extra", costType: "flat" },
            { name: "Condicional", cost: 1, type: "extra", costType: "flat" },
            { name: "Contagioso", cost: 1, type: "extra", costType: "rank" },
            { name: "Descritor Variável", cost: 2, type: "extra", costType: "flat" },
            { name: "Dimensional", cost: 1, type: "extra", costType: "flat" },
            { name: "Distância Aumentada", cost: 1, type: "extra", costType: "rank" },
            { name: "Dividido", cost: 1, type: "extra", costType: "flat" },
            { name: "Duração Aumentada", cost: 1, type: "extra", costType: "rank" },
            { name: "Efeito Alternativo", cost: 1, type: "extra", costType: "flat" },
            { name: "Efeito Alternativo Dinâmico", cost: 2, type: "extra", costType: "flat" },
            { name: "Efeito Secundário", cost: 1, type: "extra", costType: "rank" },
            { name: "Impermeável", cost: 1, type: "extra", costType: "rank" },
            { name: "Inato", cost: 1, type: "extra", costType: "flat" },
            { name: "Incurável", cost: 1, type: "extra", costType: "flat" },
            { name: "Indireto", cost: 1, type: "extra", costType: "flat" },
            { name: "Multiataque", cost: 1, type: "extra", costType: "rank" },
            { name: "Penetrante", cost: 1, type: "extra", costType: "flat" },
            { name: "Percepção", cost: 1, type: "extra", costType: "rank" }, // Based on Distância Aumentada logic or separate
            { name: "Preciso", cost: 1, type: "extra", costType: "flat" },
            { name: "Reação", cost: 3, type: "extra", costType: "rank" },
            { name: "Reversível", cost: 1, type: "extra", costType: "flat" },
            { name: "Ricochetear", cost: 1, type: "extra", costType: "flat" },
            { name: "Seletivo", cost: 1, type: "extra", costType: "rank" },
            { name: "Sustentado", cost: 0, type: "extra", costType: "rank" }, // Special
            { name: "Sutil", cost: 1, type: "extra", costType: "flat" },
            { name: "Teleguiado", cost: 1, type: "extra", costType: "flat" },
            { name: "Traiçoeiro", cost: 1, type: "extra", costType: "flat" }
        ],
        FLAWS: [
            { name: "Distração", cost: -1, type: "flaw", costType: "rank" },
            { name: "Cansativo", cost: -1, type: "flaw", costType: "rank" },
            { name: "Limitado", cost: -1, type: "flaw", costType: "rank" },
            { name: "Incontrolável", cost: -1, type: "flaw", costType: "rank" },
            { name: "Ativação", cost: -1, type: "flaw", costType: "flat" },
            { name: "Sentido Dependente", cost: -1, type: "flaw", costType: "rank" },
            { name: "Efeito Colateral", cost: -1, type: "flaw", costType: "rank" },
            { name: "Inseguro", cost: -1, type: "flaw", costType: "flat" },
            { name: "Exigente", cost: -1, type: "flaw", costType: "flat" }
        ],
        ADVANTAGES: {
            geral: [
                { name: "Avaliação", desc: "Você é capaz de avaliar as habilidades de combate de um oponente. Escolha um alvo que possa perceber e faça um teste de Intuição como uma ação livre, oposto pelo teste de Enganação do alvo. Se você vencer, o mestre compara os bônus de ataque e defesa do alvo com os seus e diz se eles são melhores, piores ou iguais aos seus. A cada grau de sucesso adicional, você descobre um dos bônus do alvo com exatidão. Se perder o teste oposto, você não descobre nada. Com mais de um grau de falha, o mestre pode mentir ou de alguma outra forma exagerar os bônus do alvo." },
                { name: "Benefício", desc: "Você tem alguma gratificação ou benefício adicional significativo. A natureza exata do benefício fica a seu cargo e do mestre. Como regra geral, o benefício não deve exceder os de qualquer outra vantagem, ou um efeito de poder que custe 1 ponto. Exemplos incluem Ambidestria, Autorização de Segurança, Identidade Alternativa, Imunidade Diplomática, Riqueza, Status ou Zerado." },
                { name: "Capanga", desc: "Você tem um seguidor ou capanga. Este capanga é um personagem independente com 15 pontos de poder. Capangas estão sujeitos aos limites de nível de poder e não podem ter seus próprios capangas. Capangas perdidos são substituídos entre as aventuras." },
                { name: "De Pé", desc: "Você passa de caído para de pé como uma ação livre sem a necessidade de um teste da perícia Acrobacia." },
                { name: "Destemido", desc: "Você é imune a todos os efeitos de medo. Na prática, isto é o efeito Imunidade a Medo (veja o Capítulo 6: Poderes)." },
                { name: "Duro de Matar", desc: "Quando sua condição se torna moribundo, você estabiliza automaticamente na rodada seguinte sem precisar de um teste de Vigor. Um dano futuro ainda pode matá-lo." },
                { name: "Equipamento", desc: "Você tem 5 pontos por graduação nesta vantagem para gastar em equipamento. Isso inclui veículos e quartel general. Veja o Capítulo 7: Apetrechos & Equipamento para detalhes sobre equipamento e seu custo." },
                { name: "Esconder-se à Plena Vista", desc: "Você pode se esconder sem necessidade de um teste de Enganação ou de Intimidação e sem qualquer tipo de distração, e sem penalidade no seu teste de Furtividade. Você ainda assim precisa ter algum tipo de cobertura ou camuflagem ao alcance de sua velocidade normal para se esconder." },
                { name: "Esforço Extraordinário", desc: "Ao usar esforço extra, você pode ganhar dois dos benefícios listados, e até mesmo somar dois do mesmo tipo de benefício. No entanto, você também dobra o custo do esforço; você fica exausto no começo do turno depois do seu esforço extraordinário. Gastar pontos heróicos no começo do seu próximo turno reduz o custo do esforço para fatigado." },
                { name: "Interpor-se", desc: "Uma vez por rodada, quando um aliado dentro do alcance de sua velocidade normal for acertado por um ataque, você pode escolher se colocar entre o atacante e seu aliado como uma reação, tornando-se o alvo do ataque no lugar dele. O ataque acerta você em vez de seu aliado." },
                { name: "Memória Eidética", desc: "Você tem uma lembrança perfeita de tudo que já experienciou. Você ganha um bônus de circunstância de +5 em testes para se lembrar das coisas. Você também pode fazer testes da perícia Especialidade para responder a questões e dar informação como se fosse treinado." },
                { name: "Parceiro", desc: "Você tem outro personagem que atua como seu parceiro e ajudante. Crie o parceiro como um personagem independente com 5 pontos de poder, limitado pelo nível de poder da série. O total de pontos de poder de um parceiro deve ser menor que o seu. Parceiros não são capangas, mas personagens completos em si mesmos." },
                { name: "Segunda Chance", desc: "Escolha um perigo específico (como queda, ser derrubado, controle da mente). Caso falhe em um teste contra essa ameaça, você pode fazer outro teste imediatamente, e usar o melhor entre os dois resultados. Você só ganha uma segunda chance para cada teste." },
                { name: "Tolerância Maior", desc: "Você tem um bônus de +5 em testes para evitar ficar fatigado e em testes para prender a respiração, para evitar dano devido à fome ou à sede, para evitar dano de ambientes quentes ou frios e para resistir à sufocação e ao afogamento." },
                { name: "Trabalho em Equipe", desc: "Você é eficiente em ajudar seus amigos. Quando você ajuda em um teste de equipe, você ganha um bônus de circunstância de +5 no seu teste. Este bônus também se aplica à ação Auxílio e a Ataques em Equipe." },
                { name: "Transe", desc: "Através do controle da respiração e do corpo, você pode entrar em transe profundo. Isso leva um minuto de meditação ininterrupta e um teste de Prontidão (CD 15). Efeitos de veneno e de doença são suspensos pela duração do transe. Você fica consciente de seus arredores e pode sair dele a qualquer momento." }
            ],
            combate: [
                { name: "Ação em Movimento", desc: "Quando faz uma ação padrão e uma ação de movimento, você pode se mover tanto antes quanto depois da ação padrão, desde que a distância total não exceda a sua velocidade normal." },
                { name: "Agarrar Aprimorado", desc: "Você pode agarrar com apenas um braço, deixando o outro livre para realizar outras ações. Você não fica vulnerável enquanto agarrando (veja Agarrar no Capítulo 8: Ação & Aventura)." },
                { name: "Agarrar Preciso", desc: "Você pode usar seu bônus de Destreza, ao invés do seu bônus de Força, para agarrar seus oponentes. Você não fica vulnerável enquanto agarrando (veja Agarrar no Capítulo 8: Ação & Aventura)." },
                { name: "Agarrar Rápido", desc: "Quando acerta um ataque desarmado, você pode fazer um teste de agarrar imediatamente contra o alvo como uma ação livre. Seu ataque desarmado causa dano normal e conta como o teste de ataque inicial exigido para agarrar seu oponente." },
                { name: "Ambiente Favorito", desc: "Você é especialmente adaptado a lutar em determinado ambiente. Exemplos incluem debaixo d’água, no espaço, no calor ou frio extremos, na floresta e assim por diante. Quando estiver no seu ambiente favorito, você ganha um bônus de circunstância de +2 em testes de ataque ou nas defesas ativas. Escolha no começo de cada um de seus turnos onde o bônus se aplica. Este bônus de circunstância não é afetado pelo nível de poder." },
                { name: "Arma Improvisada", desc: "Quando usa uma arma de combate corpo-a-corpo improvisada — de uma cadeira a um poste de luz —, você usa seu bônus da perícia Combate Corpo-a-Corpo: Desarmado para testes de ataque com a “arma” em vez do bônus geral de Combate Corpo-a-Corpo. Graduações adicionais nesta vantagem concedem um bônus de +1 no Dano com armas improvisadas por graduação. Seu bônus máximo de Dano continua limitado pelo nível de poder." },
                { name: "Armação", desc: "Você pode transferir os benefícios do uso de uma perícia de interação em combate para um de seus companheiros. Por exemplo, você pode fintar e deixar seu alvo vulnerável contra um ou mais aliados em seu(s) próximo(s) ataque(s), em vez de deixá-lo vulnerável contra você. Cada graduação nesta vantagem permite que você transfira o benefício para mais um aliado. O teste da perícia de interação exige sua ação normal, e os aliados afetados devem ser capazes de interagir com você (ou de pelo menos ver a armação) para se beneficiar dela." },
                { name: "Ataque Acurado", desc: "Quando faz um ataque acurado (veja Manobras, página 191), você pode aceitar uma penalidade de até –5 no modificador de efeito do ataque e somar o mesmo número (até +5) no bônus de ataque." },
                { name: "Ataque à Distância", desc: "Você tem um bônus de +1 em testes de ataque à distância por graduação nesta vantagem. Seu bônus de ataque total continua limitado pelo nível de poder." },
                { name: "Ataque Corpo-a-Corpo", desc: "Você ganha um bônus de +1 em testes de ataque corpo -a-corpo por graduação nesta vantagem. Seu bônus de ataque total continua limitado pelo nível de poder. Esta vantagem é melhor para personagens hábeis em todos os tipos de combate corpo-a-corpo. Para um personagem competente com um tipo específico de ataque, use a perícia Combate Corpo-a-Corpo." },
                { name: "Ataque Defensivo", desc: "Quando faz um ataque defensivo (veja Manobras, página 191), você pode aceitar uma penalidade de até –5 no bônus de ataque e somar o mesmo número (até +5) em suas duas defesas ativas (Esquiva e Aparar)." },
                { name: "Ataque Dominó", desc: "Se incapacitar um capanga com um ataque, você pode fazer um ataque extra imediato como uma ação livre contra outro capanga que esteja a seu alcance e adjacente ao alvo anterior. O ataque extra é feito com os mesmos valores do primeiro. Você pode continuar usando esta vantagem até que falhe ou até que não haja mais capangas dentro do alcance do seu ataque ou de seu último alvo. Uma segunda graduação nesta vantagem permite que você ataque capangas que não estejam adjacentes, movendo-se entre os ataques se necessário. Você não pode se mover mais do que sua velocidade total na rodada, independentemente da quantidade de ataques que faça. Você para de atacar uma vez que falhe, percorra todo seu movimento ou não haja mais capangas dentro do seu alcance." },
                { name: "Ataque Imprudente", desc: "Quando faz um ataque imprudente (veja Manobras, página 191), você pode aceitar uma penalidade de até –5 em suas defesas ativas (Esquiva ou Aparar) e somar o mesmo número (até +5) no bônus de ataque." },
                { name: "Ataque Poderoso", desc: "Quando faz um ataque poderoso (veja Manobras, página 191), você pode aceitar uma penalidade de até –5 no bônus de ataque e somar o mesmo número (até +5) no modificador de efeito do ataque." },
                { name: "Ataque Preciso", desc: "Quando faz ataques corpo-a-corpo ou à distância (escolha um), você ignora as penalidades no teste de ataque devido a cobertura ou camuflagem (escolha um), embora cobertura total ainda o impeça de realizar ataques. Cada graduação adicional nesta vantagem permite que você escolha uma opção adicional, então, com Ataque Preciso 4, todos os seus ataques (corpo-a-corpo e à distância) ignoram as penalidades por cobertura e por camuflagem.", max: 4 },
                { name: "Crítico Aprimorado", desc: "Aumente sua ameaça de crítico com um ataque específico (escolhido quando você adquire esta vantagem) em 1, permitindo que você tire um acerto crítico com um 19 ou 20 naturais. Cada graduação adicional se aplica a um ataque diferente ou aumenta sua ameaça de crítico com um mesmo ataque em mais 1, até um máximo de ameaça de 16-20 com 4 graduações. Apenas um 20 natural é um acerto automático, e um ataque que erre não é um crítico.", max: 4 },
                { name: "Defesa Aprimorada", desc: "Quando usa a ação defender-se (veja Defender-se no Capítulo 8: Ação & Aventura), você ganha um bônus de circunstância de +2 em testes de suas defesas ativas por toda a rodada." },
                { name: "Derrubar Aprimorado", desc: "Você não sofre penalidades em seu teste de ataque para derrubar um oponente e ele não ganha a oportunidade para derrubá-lo. Ao realizar um ataque para derrubar, faça um teste oposto entre a sua Acrobacia ou Atletismo contra a Acrobacia ou Atletismo do seu oponente; você escolhe o que seu oponente vai usar para se defender, em vez de ele escolher (veja Derrubar no Capítulo 8: Ação & Aventura)." },
                { name: "Desarmar Aprimorado", desc: "Você não sofre penalidades em seu teste de ataque para desarmar um oponente e ele não ganha a oportunidade para desarmá-lo (veja Desarmar no Capítulo 8: Ação & Aventura)." },
                { name: "Esquiva Fabulosa", desc: "Você é especialmente ligado ao perigo. Você não fica vulnerável quando surpreso ou de outra maneira pego desatento. Você ainda fica vulnerável devido a efeitos que limitam sua mobilidade." },
                { name: "Estrangular", desc: "Se você for bem-sucedido em agarrar e imobilizar um oponente (veja Agarrar, página 187), você pode estrangulá-lo, fazendo seu oponente começar a sufocar enquanto você o imobiliza (veja Sufocamento, página 180)." },
                { name: "Evasão Combate", desc: "Você tem um bônus de circunstância de +2 em testes de salvamento de Esquiva para evitar efeitos de área (veja o extra Área no capítulo Poderes). Se tiver 2 graduações nesta vantagem, seu bônus de circunstância aumenta para +5.", max: 2 },
                { name: "Imobilizar Aprimorado", desc: "Quando você agarra, é difícil escapar. Oponentes agarrados sofrem uma penalidade de –5 em testes para escapar." },
                { name: "Iniciativa Aprimorada", desc: "Você ganha um bônus de +4 em testes de iniciativa por graduação nesta vantagem." },
                { name: "Luta no Chão", desc: "Você não sofre penalidade de circunstância em testes de ataque por estar caído, e oponentes adjacentes não ganham o bônus de circunstância de costume para ataques corpo-a-corpo contra você." },
                { name: "Maestria em Arremesso", desc: "Você tem um bônus de dano de +1 com armas arremessadas por graduação nesta vantagem. Você também pode arremessar objetos normalmente inofensivos — cartas de baralho, canetas, clipes de papel, etc. — como armas com um bônus de dano igual à sua graduação nesta vantagem e distância baseada na graduação mais alta entre sua graduação nesta vantagem e sua Força (veja À Distância no Capítulo 6: Poderes). Seu bônus de dano máximo com qualquer ataque continua limitado pelo nível de poder." },
                { name: "Mira Aprimorada", desc: "Você tem um olho mais aguçado no que tange combate à distância. Quando usa uma ação padrão para mirar, você ganha o dobro do bônus de circunstância normal: +10 para um ataque corpo-a-corpo ou para um ataque à distância contra um oponente adjacente, +5 para um ataque à distância contra alvos mais longe que isso. Veja Mirar, página 189, para detalhes." },
                { name: "Prender Arma", desc: "Quando usa a ação defender-se (veja Defender-se no capítulo Ação & Aventura) e você se defende com sucesso de um ataque corpo-a-corpo com arma, você pode tentar desarmar seu oponente de imediato, como uma reação. A tentativa de desarme é feita normalmente, incluindo a oportunidade que o atacante ganha para desarmar você." },
                { name: "Quebrar Aprimorado", desc: "Você não sofre penalidades em testes de ataque para acertar um objeto segurado por outro personagem (veja Quebrar no Capítulo 8: Ação & Aventura)." },
                { name: "Quebrar Arma", desc: "Quando usa a ação defender-se (veja Defender-se no capítulo Ação & Aventura) e você se defende com sucesso de um ataque corpo-a-corpo com arma, você pode fazer um ataque contra a arma do atacante de imediato como uma reação. Isso exige um teste de ataque e causa dano normal à arma, caso acerte (veja Quebrar no Capítulo 8: Ação & Aventura)." },
                { name: "Redirecionar", desc: "Se você for bem-sucedido em ludibriar um oponente (veja Ludibriar, na descrição de Enganação, no Capítulo 4: Perícias), pode redirecionar um ataque contra você que tenha falhado para outro alvo como uma reação. O novo alvo deve estar adjacente a você e dentro do alcance do ataque. O atacante faz um novo teste de ataque com os mesmos modificadores do primeiro contra o novo alvo." },
                { name: "Rolamento Defensivo", desc: "Você recebe um bônus em sua Resistência igual à sua graduação nesta vantagem, mas isso é considerado uma defesa ativa similar a Esquiva e Aparar (veja Defesas Ativas no capítulo Habilidades), então você perde este bônus sempre que estiver vulnerável ou indefeso. O total da sua Resistência, incluindo esta vantagem, continua limitado pelo nível de poder. Esta vantagem é comum para heróis que não tenham velocidade ou salvamento super humanas, dependendo de sua agilidade e treinamento para evitar dano." },
                { name: "Saque Rápido", desc: "Você pode sacar uma arma de um coldre ou bainha como uma ação livre, ao invés de uma ação de movimento." }
            ],
            pericia: [
                { name: "Artífice", desc: "Usar Magia para criar itens" },
                { name: "Assustar", desc: "Intimidação para fintar (Startle)" },
                { name: "Atraente", desc: "Você é bonito, o que concede um bônus de +2 em testes de Enganação e de Persuasão para enganar, seduzir ou mudar a atitude de qualquer um que possa ser atraído por você. Com 2 graduações, você é realmente lindo, o que aumenta o bônus para +5. Este bônus não conta como parte de seu bônus de perícia em termos de nível de poder, mas também não se aplica a pessoas que sua aparência não poderia influenciar (à escolha do mestre). Embora super-heróis tendam a ter boa aparência, esta vantagem é reservada para personagens com aparência especialmente impressionante.", max: 2 },
                { name: "Bem Informado", desc: "Você é excepcionalmente bem informado. Quando encontrar um indivíduo ou organização pela primeira vez, você pode fazer um teste das perícias Investigação ou Persuasão para ver se seu personagem já ouviu alguma coisa sobre o alvo. Use as diretrizes para obter informações na descrição da perícia Investigação para determinar o nível de informação que você obtém. Você recebe apenas um teste por alvo na primeira vez que o encontra, embora o mestre possa permitir outro quando você encontrar o alvo de novo, depois de algum tempo." },
                { name: "Bem Relacionado", desc: "Você conhece pessoas que podem ajudá-lo eventualmente. Pode ser com conselhos, informações, ajuda jurídica ou acesso a recursos. Você pode pedir esses favores com um teste de Persuasão. O mestre determina a CD do teste, baseado na ajuda exigida. Um favor simples tem CD 10, que pode aumentar até CD 25 ou mais para favores especialmente difíceis, perigosos ou caros. Você pode gastar um ponto heróico para garantir o favor automaticamente, caso o mestre permita. Note que favores devem ajudar a resolver a trama, não resolvê-la por si só, e o mestre pode vetar qualquer pedido que possa estragar a aventura. Usar esta vantagem sempre exige pelo menos alguns minutos (mas normalmente muito mais) e os meios de entrar em contato com seus aliados para pedir ajuda." },
                { name: "Contatos", desc: "Você tem um grande número de contatos, e eles são tão bem informados, que você pode fazer um teste de Investigação para obter informações em apenas um minuto (presumindo-se que tenha os meios para comunicar-se com seus contatos). Mais testes de Investigação para obter mais informação sobre o mesmo assunto exigem a quantidade normal de tempo, uma vez que você precisa ir além de sua rede imediata de contatos." },
                { name: "Empatia com Animais", desc: "Você tem uma conexão especial com os animais e pode usar perícias de interação neles normalmente, sem precisar falar um idioma que o animal compreenda (você se comunica através de gestos e linguagem corporal). Os personagens normalmente sofrem uma penalidade de circunstância de –10 para usar perícias de interação em animais, devido a seu Intelecto reduzido e falta de idioma." },
                { name: "Fascinar", desc: "Uma de suas perícias de interação é tão eficaz que você pode capturar e prender a atenção de outras pessoas com ela. Escolha Enganação, Intimidação ou Persuasão ao adquirir esta vantagem. Você também pode fascinar com a perícia Especialidade apropriada, como um músico ou cantor, de acordo com o mestre. Você está sujeito às diretrizes normais das perícias de interação, e combate ou outros perigos imediatos tornam esta vantagem inútil. Use uma ação padrão e faça um teste de perícia de interação contra um teste oposto de seu alvo (Intuição ou a defesa Vontade). Caso seja bemsucedido, o alvo fica em transe. Você pode manter o efeito com uma ação padrão por rodada, concedendo ao alvo um novo teste de salvamento. O efeito termina quando você para de atuar, quando o alvo resistir com sucesso, ou caso qualquer outro perigo imediato se apresente. Como todas as perícias de interação, você pode usar Fascinar em um group, mas você deve afetar todos no grupo da mesma forma. Você pode comprar esta vantagem mais de uma vez. A cada nova compra, ela se aplica a uma perícia diferente." },
                { name: "Faz-Tudo", desc: "Você pode usar qualquer perícia sem treinamento, mesmo perícias ou aspectos de perícias que normalmente não podem ser usados sem treinamento, embora você ainda precise das ferramentas apropriadas caso a perícia assim o exija." },
                { name: "Ferramentas Aprimoradas", desc: "Você ignora penalidades de circunstância por estar sem as ferramentas apropriadas, uma vez que pode improvisar ferramentas suficientes com o que quer que tenha à mão. Se forçado a trabalhar sem quaisquer ferramentas, você sofre apenas –2 de penalidade." },
                { name: "Finta Ágil", desc: "Você pode usar seu bônus de Acrobacia ou suas graduações de movimento no lugar de Enganação para fintar e realizar truques em combate como se o seu bônus de Acrobacia ou suas graduações de velocidade fossem o seu bônus de Enganação (veja a descrição da perícia Enganação, no Capítulo 4: Perícias). Seu adversário se opõe à essa tentativa com Acrobacia ou Intuição (o que for melhor)." },
                { name: "Idiomas", desc: "Você sabe falar idiomas adicionais. Com uma graduação nesta vantagem, você sabe um idioma adicional. Para cada graduação adicional, você dobra o número de idiomas adicionais: dois para 2 graduações, quatro para 3, oito para 4, etc. Assim, um personagem com Idiomas 7 é fluente em 64 idiomas! Você é fluente e alfabetizado em todos os idiomas que conheça. Para a capacidade de compreender qualquer idioma, veja o efeito Compreender no Capítulo 6: Poderes." },
                { name: "Inimigo Favorito", desc: "Você tem um tipo especial de oponente que estudou ou contra o qual é especialmente eficaz. Pode ser um tipo de criatura (alienígenas, animais, robôs, mutantes, mortos-vivos, etc.), uma profissão (soldados, oficiais de polícia, membros da yakuza, etc.) ou qualquer outra categoria que o mestre aprove. Categorias especialmente amplas como “humanos” ou “vilões” não são permitidas. Você ganha um bônus de circunstância de +2 em teste de Enganação, Intimidação, Intuição e Percepção ao lidar com seu Inimigo Favorito. Este bônus de circunstância não está limitado pelo nível de poder." },
                { name: "Inventor", desc: "Você pode usar a perícia Tecnologia para criar invenções. Veja Inventando, página 153, para detalhes." },
                { name: "Maestria em Perícia", desc: "Escolha uma perícia. Você pode fazer testes de rotina com ela mesmo sob pressão (veja Testes de Rotina no capítulo O Básico). Esta vantagem não permite que você faça testes de rotina com perícias que normalmente não os permitem. Você pode pegar esta vantagem múltiplas vezes para perícias diferentes." },
                { name: "Rastrear", desc: "Você pode usar a perícia Percepção para seguir rastros visualmente como no efeito Sentidos de Rastreio (veja o Capítulo 6: Poderes)." },
                { name: "Ritualista", desc: "Você pode usar a perícia Especialidade: Magia para criar rituais mágicos (veja página 154). Esta vantagem normalmente é um poder mágico secundário ou apoio para feiticeiros super-humanos, e pode ser a única forma de magia disponível para alguns tipos “amadores”." },
                { name: "Tontear", desc: "Você pode fazer um teste de Enganação ou de Intimidação (escolha qual perícia ao comprar esta vantagem) para fazer com que seu oponente hesite em combate. Faça um teste de perícia como uma ação padrão contra o teste de salvamento do alvo (a mesma perícia, Intuição ou a defesa Vontade, o que tiver o bônus mais alto). Se você vencer, seu alvo fica tonto (capaz de realizar apenas uma ação padrão) até o fim da sua próxima rodada. A habilidade para deixar alguém Tonto com Enganação e com Intimidação são vantagens diferentes. Compre duas graduaçoes desta vantagem para ser capaz de fazer as duas coisas.", max: 2 },
                { name: "Zombar", desc: "Você pode desmoralizar um oponente com Enganação em vez de Intimidação (veja Desmoralizar, na descrição de Intimidação, no Capítulo 4: Perícias), menosprezando e minando a confiança ao invés de fazer ameaças. Os alvos resistem usando Enganação, Intuição ou a defesa de Vontade." }
            ],
            sorte: [
                { name: "Esforço Supremo", desc: "Você pode gastar um ponto heróico em um teste específico para tratar a rolagem como um 20. Isso não é um 20 natural. Você escolhe o teste específico a que esta vantagem se aplica quando a adquire. Exemplos incluem Mira Suprema, Perícia Suprema ou Salvamento Supremo." },
                { name: "Inspirar", desc: "Você pode inspirar seus aliados a feitos grandiosos. Uma vez por cena, usando uma ação padrão e gastando um ponto heróico, seus aliados capazes de interagir com você ganham um bônus de circunstância de +1 por graduação de Inspirar em todos os testes até o início de sua próxima rodada, com um limite máximo de +5." },
                { name: "Liderança", desc: "Sua presença devolve a segurança e empresta coragem a seus aliados. Como uma ação padrão, você pode gastar um ponto heróico para remover uma das seguintes condições de um aliado com quem possa interagir: tonto, fatigado ou atordoado." },
                { name: "Sorte", desc: "Uma vez por rodada, você pode escolher rerolar uma rolagem do dado, da mesma forma que gastando pontos heróicos. Você pode fazer isso uma quantidade de vezes por sessão de jogo igual à sua graduação de Sorte (máximo de metade do NP)." },
                { name: "Sorte de Principiante", desc: "Gastando um ponto heróico, você ganha 5 graduações em uma perícia à sua escolha em que tenha 4 ou menos graduações. Essas graduações temporárias duram toda a cena." },
                { name: "Tomar a Iniciativa", desc: "Você pode gastar um ponto heróico para agir primeiro na ordem de iniciativa. Você só pode fazer isso no início do combate, quando normalmente faria seu teste de iniciativa." }
            ]
        },
        EQUIPMENT: [
            { name: "Armas Brancas", desc: "Faca (2 EP), Bastão (2 EP), Espada (3 EP), Machado (3 EP)" },
            { name: "Pistolas", desc: "Leve (6 EP), Pesada (8 EP), Revólver (6 EP)" },
            { name: "Rifles/Escopetas", desc: "Rifle de Assalto (15 EP), Escopeta (8 EP), Sniper (15 EP)" },
            { name: "Outras Armas", desc: "Granada (15 EP), Besta (6 EP), Arco (6 EP)" },
            { name: "Proteções", desc: "Armadura de Couro (1 EP), Colete (4 EP), Escudo (5 EP)" },
            { name: "Utilitários", desc: "Algemas (1 EP), Lanterna (1 EP), Corda (1 EP), GPS (1 EP)" },
            { name: "Veículos", desc: "Moto (10 EP), Carro (10 EP), Van (10 EP)" }
        ]
    };

    const ABILITY_DESCRIPTIONS = {
        str: `A Força mede o poder muscular e a habilidade de aplicá-lo.\nSuas graduações de Força se aplicam:\n\n• Ao dano causado por ataques desarmados ou baseados em Força.\n• Ao peso que você pode erguer, carregar e arremessar.\n• A testes da perícia Atletismo.`,
        sta: `O Vigor é a saúde e resiliência física geral. É importante porque afeta a sua habilidade de resistir à maioria das formas de dano. Suas graduações de Vigor se aplicam:\n\n• À defesa Resistência, para resistir a dano.\n• À defesa Fortitude, para resistir a efeitos que visem sua saúde.\n• A testes de Vigor para resistir ou recuperar-se de coisas que afetam sua saúde quando uma defesa específica não se aplica.`,
        agl: `A Agilidade é o equilíbrio e velocidade física. Suas graduações de Agilidade se aplicam:\n\n• À defesa Esquiva, para evitar ataques à distância.\n• Ao bônus de Iniciativa, para agir primeiro em combate.\n• A testes das perícias Acrobacia e Furtividade.\n• A testes de Agilidade para feitos de coordenação, movimento e reação rápida quando uma perícia específica não se aplica.`,
        dex: `A Destreza mede a sua coordenação, precisão e destreza manual. Suas graduações de Destreza se aplicam:\n\n• A testes de ataque à distância.\n• A testes das perícias Prestidigitação e Veículos.\n• A testes de Destreza para feitos de motricidade e precisão fina quando uma perícia específica não se aplica.`,
        fgt: `A Luta mede a sua habilidade em combate corpo-a-corpo, de acertar o alvo a esquivar-se e efetuar contra-ataques. Suas graduações de Luta se aplicam:\n\n• A testes de ataque em combate corpo-a-corpo.\n• À defesa Aparar, para evitar ataques feitos em combate corpo-a-corpo.`,
        int: `O Intelecto cobre as capacidades de raciocínio e aprendizagem. Um personagem com uma alta graduação em Intelecto tende a ter muitos conhecimentos. Suas graduações de Intelecto se aplicam:\n\n• A testes das perícias Especialidade, Investigação, Tecnologia e Tratamento.\n• A testes de Intelecto para resolver problemas com raciocínio quando uma perícia específica não se aplica.`,
        awe: `Enquanto Intelecto cobre o raciocínio, Prontidão descreve o bom senso e a intuição — o que alguns chamam de “sabedoria”. Um personagem com Intelecto alto e Prontidão baixa pode ser um “professor desatento”, esperto, mas nem sempre ciente do que está acontecendo ao seu redor. Por outro lado, um personagem não muito brilhante (com Intelecto baixo) pode ter bastante bom senso (Prontidão alta). Seu modificador de Prontidão se aplica:\n\n• À defesa Vontade, para resistir ataques contra sua mente.\n• A testes das perícias Intuição e Percepção.\n• A testes de Prontidão para resolver questões de intuição quando uma perícia específica não se aplica.`,
        pre: `A Presença é a força de personalidade e o magnetismo pessoal. É útil para heróis que pretendam se tornar líderes e também para aqueles que desejam causar medo no coração dos criminosos com sua presença. Seu modificador de Presença se aplica:\n\n• A testes das perícias Enganação, Intimidação e Persuasão.\n• A testes de Presença para influenciar outras pessoas quando uma perícia específica não se aplica.`,

        // Skills
        acro: `ACROBACIA (Agilidade • Apenas Treinado)\nUse Acrobacia para fazer saltos mortais, rolamentos e outras manobras acrobáticas.\n\nCambalhotas: Teste (CD 15) para reduzir o dano de queda em 1 por grau de sucesso. Se reduzido a 0, você rola e fica de pé (ação livre).\n\nEquilibrar-se: Mover-se em superfícies precárias (Velocidade -1). Falha = gasta movimento apenas para manter equilíbrio. 2+ graus de falha = cai. Você fica Vulnerável enquanto se equilibra.\n\nFicar de Pé: Teste (CD 20) para levantar como ação livre. Se falhar, gasta ação de movimento e continua caído.\n\nManobrar: Salto sobre oponente, agarrar-se a bordas, atravessar obstáculos. Sucesso realiza a manobra; falha 2+ graus normalmente significa que você escorrega e fica caído.`,
        ath: `ATLETISMO (Força)\nUse Atletismo para feitos físicos como saltar, escalar, nadar e cavalgar animais.\n\nCorrer: Teste (CD 15, ação livre) para aumentar velocidade em +1 por uma rodada.\n\nEscalar: Velocidade -2 como ação de movimento. Falha = não avança; 2+ graus falha = cai. Você fica Vulnerável enquanto escala (salvo CD +5). Tentar sem ferramentas impõe penalidade de -5.\n\nNadar: Teste (CD 10) permite nadar à Velocidade -2. Com mais de um grau de falha, você afunda e precisa prender o fôlego.\n\nSaltar: O resultado do teste define a distância coberta com um salto (veja tabela de medidas).\n\nCaindo: Causa 4 graduações de dano + dobro das graduações de distância, até máximo de 16.`,
        rc: `COMBATE À DISTÂNCIA (Destreza)\nTreinado em um tipo específico de ataque à distância. Cada ataque é uma perícia separada (ex: Armas de Fogo, Controle do Fogo, Arremesso). Concede bônus nos testes de ataque igual à sua graduação.\n\nPara um bônus em todos os ataques à distância, veja a vantagem Ataque à Distância.`,
        cc: `COMBATE CORPO-A-CORPO (Luta)\nTreinado em um tipo específico de ataque corpo-a-corpo (ex: Espadas, Desarmado). Concede bônus nos testes de ataque igual à sua graduação.\n\nNota: Desarmado inclui socos e chutes, mas não se aplica a agarrar ou derrubar. Para um bônus em todos os ataques corpo-a-corpo, veja a vantagem Ataque Corpo-a-Corpo.`,
        dec: `ENGANAÇÃO (Presença • Interação)\nFazer os outros acreditarem no que você quer. Usar em combate é ação padrão (ou movimento com -5).\n\nBlefar: Contar mentiras. Oposto por Intuição ou Enganação do alvo.\n\nDisfarçar: Mudar aparência (maquiagem, fantasias). Oposto por Percepção. Exige 10 minutos. Penas de -5 para sexos ou raças diferentes. Bônus de +2 a +10 para observadores que conheçam o alvo.\n\nFintar: Ação padrão. Se vencer o teste oposto, o alvo fica Vulnerável contra seu próximo ataque até o fim de seu próximo turno.\n\nInsinuar: Enviar mensagens disfarçadas. CDs 10 (básica), 15 (complexa), 20 (informação nova). Oponente pode notar com Intuição.\n\nLudibriar: Fazer o oponente tomar ação perigosa. Se você vencer, ele ignora o perigo. Falha 2+ graus deixa você Vulnerável.`,
        exp: `ESPECIALIDADE (Intelecto • Apenas Treinado)\nConhecimento e treinamento em campos específicos (disciplinas acadêmicas ou profissionais). Cada uma é adquirida em separado (ex: Policial, Direito, Ciência).\n\n• Responder perguntas: CD 10 (fácil), 15 (normal), 20+ (difícil).\n• Praticar profissão: Saber realizar tarefas diárias e usar ferramentas.\n\nMuitas especialidades usam Intelecto, mas artes podem usar Presença e atividades manuais podem usar Destreza. Sem treinamento, pode-se lidar apenas com tarefas básicas (CD 10-15).`,
        ste: `FURTIVIDADE (Agilidade)\nPassar despercebido. Velocidade -1 enquanto usa Furtividade (ou velocidade normal com -5 no teste).\n\nEsconder-se: Exige cobertura ou camuflagem. Oposto por Percepção. Se notado, exige distração (Enganação/Intimidação) para tentar se esconder novamente.\n\nSombra: Seguir alguém em velocidade normal (exige alguma cobertura). Se notado, pode tentar Enganação para parecer coincidência.`,
        intimid: `INTIMIDAÇÃO (Presença • Interação)\nUso de ameaças reais ou veladas para compelir outros.\n\nCoagir: Ação padrão oposta por Intuição ou Vontade do alvo. Se vencer, alvo age como Amistoso apenas na sua presença. Falha 2+ graus pode fazer o alvo agir contra você.\n\nDesmoralizar: Ação padrão em combate. Se vencer, alvo fica Prejudicado (-2 em testes) por 1 rodada. 4+ graus sucesso deixa o alvo Desabilitado.\n\nIntimidando Capangas: Pode intimidar um grupo inteiro com um único teste se todos puderem ver/ouvir você.`,
        ins: `INTUIÇÃO (Prontidão)\nDiscernir sentimentos, intenções, linguagem corporal e tom de voz.\n\nAvaliar: Notar se alguém é honrado ou sentir o humor social (CD 20).\n\nDetectar Ilusão: Teste em segredo (CD 10 + graduações de Ilusão) para perceber natureza falsa.\n\nDetectar Influência: CD 10 + graduação do efeito.\n\nResistir Influência: Opor-se a Enganação, Intimidação ou Persuasão alheia. Se seu teste superar o do oponente, você não é afetado.`,
        inv: `INVESTIGAÇÃO (Intelecto • Apenas Treinado)\nProcurar pistas, reunir informações, questionar e analisar evidências.\n\nProcurar: Revistar área (1 minuto para sala comum). CD costuma ser a Furtividade/Prestidigitação de quem escondeu.\n\nRecolher/Analisar Evidências: Coleta (CD 15). Análise forensic (CD 15+). Falha 2+ graus pode dar evidências falsas.\n\nObter Informação: Uma hora de interrogatórios/rumores (CD 10). Tentar informações restritas exige mais graus de sucesso.\n\nVigiar: Observar área imóvel. Oposto por Furtividade do alvo.`,
        perc: `PERCEPÇÃO (Prontidão)\nNotar coisas e discernir detalhes. -1 no teste a cada 3 metros de distância.\n\nOuvir: Conversa normal (CD 0), barulho baixo (CD 10). Ouvir através de porta (+5 na CD), parede sólida (+15).\n\nVer: Objeto à plena vista (CD 0), sutil (CD 5+). Detectar disfarces ou objetos plantados.\n\nDiscernir detalhes (ler lábios, etc) exige 3 graus de sucesso. Tentar novamente algo que falhou exige uma ação padrão.`,
        pers: `PERSUASÃO (Presença • Interação)\nEtiqueta, diplomacia e negociação. Não envolve mentiras (Enganação) ou ameaças (Intimidação).\n\nMudar Atitude: Teste CD 15 para melhorar a atitude em um passo. 3 graus melhora dois passos; 5 graus melhora três passos. Falha 2+ graus piora a atitude em um passo.\n\nNota: Se falhar em persuadir alguém, novas tentativas na mesma cena costumam ser inúteis a menos que a situação mude.`,
        soh: `PRESTIDIGITAÇÃO (Destreza • Manipulação)\nOcultar objetos, roubar bolsos, desvencilhar-se de amarras.\n\nEsconder: Esconder item em si ou em outro. Resultado é a CD para quem procurar.\n\nContorcer-se: CD 30 para passar por espaços onde caiba apenas sua cabeça.\n\nEmpalmar: CD 10 para truques menores sob observação.\n\nRoubar/Plantar: Pegar algo de alguém (CD 20) ou plantar objeto (exige resultado 20+). Oponente nota se a Percepção superar seu teste.`,
        tech: `TECNOLOGIA (Intelecto • Apenas Treinado • Manipulação • Ferramentas)\nOperar, construir, reparar e demolir equipamentos. Sem ferramentas imponde-se -5.\n\nConstruir/Reparar: Tempo e CD variam com complexidade. Remendar: Ação padrão, CD -5 reparo normal, dura uma cena.\n\nDemolir: Colocar explosivos (CD 10). Falha 2+ graus causa detonação prematura.\n\nSegurança: Desarmar fechaduras/alarmes. CD 10 (simples), 20 (médio), 25 (hi-tech), 30+ (experimental). Leva pelo menos um minuto.`,
        treat: `TRATAMENTO (Intelecto • Apenas Treinado • Manipulação • Ferramentas)\nTratar ferimentos e doenças. Sem suprimentos, -5 de penalidade.\n\nDiagnosticar: Pelo menos um minuto. Sucesso pode dar bônus em testes futuros.\n\nEstabilizar: Ação padrão para estabilizar personagem Moribundo.\n\nReviver: Ação padrão para remover condições Tonto ou Atordoado.\n\nTratar Doenças/Venenos: Você rola junto ao teste de salvamento do alvo. Sucesso dá +2 na resistência dele; 3+ graus dá +5.`,
        veh: `VEÍCULOS (Destreza • Apenas Treinado • Manipulação)\nOperar veículos (carros, barcos, aviões, naves). Testes apenas em condições estressantes ou manobras dramáticas.\n\nNota: Não cobre cavalgar animais (use Especialidade: Cavalgar). Você pode fazer testes para manobras como aceleração súbita, desvios ou perseguições.`
    };

    // --- Info Modal Logic ---
    const infoModal = {
        overlay: document.getElementById('infoModal'),
        title: document.getElementById('infoTitle'),
        content: document.getElementById('infoContent'),
        closeBtn: document.getElementById('infoClose')
    };

    function openInfoModal(title, text) {
        infoModal.title.textContent = title;
        infoModal.content.textContent = text;
        infoModal.overlay.classList.add('active');
    }

    if (infoModal.closeBtn) {
        infoModal.closeBtn.addEventListener('click', () => {
            infoModal.overlay.classList.remove('active');
        });
    }

    // Interactive Labels
    document.querySelectorAll('.stat-label-interactive').forEach(label => {
        label.addEventListener('click', () => {
            const key = label.dataset.info;
            const text = ABILITY_DESCRIPTIONS[key];
            const title = label.textContent;
            if (text) {
                openInfoModal(title, text);
            }
        });
    });

    // --- Advantage Builder Logic ---
    const advModal = {
        overlay: document.getElementById('advantageBuilderModal'),
        confirm: document.getElementById('ab-confirm'),
        cancel: document.getElementById('ab-cancel'),
        search: document.getElementById('adv-search'),
        lists: {
            geral: document.getElementById('adv-list-geral'),
            combate: document.getElementById('adv-list-combate'),
            pericia: document.getElementById('adv-list-pericia'),
            sorte: document.getElementById('adv-list-sorte'),
            todas: document.getElementById('adv-list-todas')
        },
        selectedData: null
    };

    function initAdvantageBuilder() {
        if (!advModal.overlay) return;

        // Helper to create row
        const createRow = (adv) => {
            const row = document.createElement('div');
            row.className = 'adv-item-row';
            row.innerHTML = `
                <div class="adv-item-main">
                    <span class="adv-item-name">${adv.name}</span>
                    <button class="adv-toggle-btn" title="Ver descrição">▼</button>
                </div>
                <div class="adv-item-details" style="display: none;">
                    <span class="adv-item-desc">${adv.desc}</span>
                </div>
            `;

            const toggle = row.querySelector('.adv-toggle-btn');
            const details = row.querySelector('.adv-item-details');

            // Toggle logic
            toggle.addEventListener('click', (e) => {
                e.stopPropagation(); // Don't trigger selection
                const isOpen = details.style.display === 'block';
                details.style.display = isOpen ? 'none' : 'block';
                toggle.textContent = isOpen ? '▼' : '▲';
                toggle.classList.toggle('active', !isOpen);
            });

            // Selection logic
            row.addEventListener('click', () => {
                document.querySelectorAll('.adv-item-row').forEach(r => r.classList.remove('selected'));
                row.classList.add('selected');
                advModal.selectedData = adv;
            });

            return row;
        };

        // Populate category lists
        const allList = advModal.lists.todas;

        for (const [category, advantages] of Object.entries(MNM_DATA.ADVANTAGES)) {
            const listEl = advModal.lists[category];

            advantages.forEach(adv => {
                // Add to specific category list
                if (listEl) {
                    listEl.appendChild(createRow(adv));
                }
                // Add to "Todas" list
                if (allList) {
                    allList.appendChild(createRow(adv));
                }
            });
        }

        // Search Logic
        if (advModal.search) {
            advModal.search.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                Object.values(advModal.lists).forEach(list => {
                    if (!list) return;
                    Array.from(list.children).forEach(row => {
                        const name = row.querySelector('.adv-item-name').textContent.toLowerCase();
                        if (name.includes(query)) {
                            row.style.display = '';
                        } else {
                            row.style.display = 'none';
                        }
                    });
                });
            });
        }

        // Tab Navigation for Modal
        const modalTabBtns = advModal.overlay.querySelectorAll('.modal-tab-btn');
        modalTabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const categoryId = btn.dataset.modaltab;

                // Toggle active classes
                modalTabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                advModal.overlay.querySelectorAll('.modal-tab-content').forEach(c => c.classList.remove('active'));
                const targetContent = document.getElementById(`mt-${categoryId}`);
                if (targetContent) targetContent.classList.add('active');
            });
        });

        advModal.cancel.addEventListener('click', () => {
            advModal.overlay.classList.remove('active');
        });

        advModal.confirm.addEventListener('click', () => {
            if (!advModal.selectedData) {
                alert("Por favor, selecione uma vantagem da lista.");
                return;
            }

            addAdvantage({
                name: advModal.selectedData.name,
                ranks: 1, // Default to 1
                desc: advModal.selectedData.desc
            });
            advModal.overlay.classList.remove('active');
        });
    }

    let advantageBuilderInitialized = false;

    function openAdvantageBuilder() {
        if (!advModal.overlay) return;

        if (!advantageBuilderInitialized) {
            initAdvantageBuilder();
            advantageBuilderInitialized = true;
        }

        advModal.selectedData = null;

        // Reset selection visual and collapsed states
        document.querySelectorAll('.adv-item-row').forEach(r => {
            r.classList.remove('selected');
            const details = r.querySelector('.adv-item-details');
            const toggle = r.querySelector('.adv-toggle-btn');
            if (details) details.style.display = 'none';
            if (toggle) {
                toggle.textContent = '▼';
            }
        });

        // Reset tabs to Geral
        const geralBtn = advModal.overlay.querySelector('[data-modaltab="adv-geral"]');
        if (geralBtn) geralBtn.click();

        advModal.overlay.classList.add('active');
    }

    // initAdvantageBuilder(); // Removed immediate call for lazy loading

    // --- Skill Builder Logic ---
    const skillModal = {
        overlay: document.getElementById('skillBuilderModal'),
        name: document.getElementById('sb-name'),
        ability: document.getElementById('sb-ability'),
        confirm: document.getElementById('sb-confirm'),
        cancel: document.getElementById('sb-cancel')
    };

    function openSkillBuilder() {
        if (!skillModal.overlay) return;
        skillModal.name.value = '';
        skillModal.ability.value = 'int'; // Default to INT
        skillModal.overlay.classList.add('active');
    }

    function closeSkillBuilder() {
        if (!skillModal.overlay) return;
        skillModal.overlay.classList.remove('active');
    }

    if (skillModal.cancel) {
        skillModal.cancel.addEventListener('click', closeSkillBuilder);
    }

    if (skillModal.confirm) {
        skillModal.confirm.addEventListener('click', () => {
            const name = skillModal.name.value.trim();
            if (!name) {
                alert('Por favor, insira um nome para a perícia.');
                return;
            }

            addSkill({
                name: name,
                ability: skillModal.ability.value,
                ranks: 0,
                misc: 0
            });
            closeSkillBuilder();
        });
    }

    // --- Power Builder Logic (Multi-Effect Visual Overhaul) ---
    const builderState = {
        powerCards: [],
        selectedPowerId: null,
        mode: 'power' // 'power' or 'equipment'
    };

    function findBuilderPowerById(id, list = builderState.powerCards) {
        for (const p of list) {
            if (p.id === id) return p;
            if (p.subEffects) {
                const found = findBuilderPowerById(id, p.subEffects);
                if (found) return found;
            }
        }
        return null;
    }

    function findBuilderParentPower(subId, list = builderState.powerCards) {
        for (const p of list) {
            if (p.subEffects && p.subEffects.some(s => s.id === subId)) return p;
            if (p.subEffects) {
                const found = findBuilderParentPower(subId, p.subEffects);
                if (found) return found;
            }
        }
        return null;
    }

    const powerModal = {
        overlay: document.getElementById('powerBuilderModal'),
        canvas: document.getElementById('pb-canvas'),
        total: document.getElementById('pb-total'),
        costLabel: document.getElementById('pb-cost-label'),
        title: document.getElementById('pb-modal-title'),
        confirmBtn: document.getElementById('pb-confirm'),
        cancelBtn: document.getElementById('pb-cancel'),
        palettes: {
            effects: document.getElementById('effects-palette'),
            extrasUniversal: document.getElementById('extras-universal'),
            extrasSpecific: document.getElementById('extras-specific'),
            flawsUniversal: document.getElementById('flaws-universal'),
            flawsSpecific: document.getElementById('flaws-specific')
        }
    };

    let editingPowerTab = null;

    function initPowerBuilder() {
        // Initialize Accordions
        document.querySelectorAll('#powerBuilderModal .accordion-header').forEach(header => {
            header.onclick = () => {
                header.classList.toggle('active');
                const content = header.nextElementSibling;
                if (content) content.classList.toggle('open');
            };
        });

        // Initialize Sub-Headers (Specific Modifiers)
        document.querySelectorAll('#powerBuilderModal .sub-header').forEach(sub => {
            sub.onclick = () => {
                sub.classList.toggle('collapsed');
                const content = sub.nextElementSibling;
                if (content) content.style.display = content.style.display === 'none' ? 'block' : 'none';
            };
        });

        // Palettes are now lazy loaded in openPowerBuilder
        // populateBuilderPalette(MNM_DATA.EFFECTS, powerModal.palettes.effects, 'effect');
        // populateBuilderPalette(MNM_DATA.EXTRAS, powerModal.palettes.extrasUniversal, 'extra');
        // populateBuilderPalette(MNM_DATA.FLAWS, powerModal.palettes.flawsUniversal, 'flaw');



        // Setup Canvas Drag/Drop

        powerModal.canvas.addEventListener('dragover', (e) => e.preventDefault());
        powerModal.canvas.addEventListener('drop', (e) => {
            e.preventDefault();
            try {
                const raw = e.dataTransfer.getData('application/json');
                if (!raw) return;
                const data = JSON.parse(raw);
                if (data.type === 'effect') {
                    // LINKED EFFECT VALIDATION (Card Logic)
                    if (builderState.powerCards.length > 0) {
                        // Check if ALL existing top-level cards have isLinked === true
                        const allLinked = builderState.powerCards.every(p => p.isLinked);
                        if (!allLinked) {
                            alert("Para adicionar múltiplos efeitos base (Linked Effects), marque a opção 'Ligado' nos cartões de efeito existentes.\n\nPara Efeitos Alternativos (Arrays), arraste o efeito para dentro de um cartão já existente.");
                            return;
                        }
                    }
                    createNewBuilderPower(data, true); // Pass true to auto-link if valid
                }
            } catch (err) { console.error(err); }
        });

        // Workspace Click (Deselection)
        powerModal.canvas.onclick = (e) => {
            if (e.target === powerModal.canvas || e.target.classList.contains('canvas-drop-area') || e.target.classList.contains('instruction-empty')) {
                builderState.selectedPowerId = null;
                renderBuilderCanvas();
                updateSpecificsPalette();
            }
        };

        if (powerModal.cancelBtn) powerModal.cancelBtn.addEventListener('click', closePowerBuilder);
        if (powerModal.confirmBtn) powerModal.confirmBtn.addEventListener('click', confirmPower);

        // Search Functionality
        const pbSearch = document.getElementById('pb-search');
        if (pbSearch) {
            pbSearch.addEventListener('input', (e) => {
                const term = e.target.value.toLowerCase();

                const filterItems = (items) => items.filter(i =>
                    i.name.toLowerCase().includes(term) ||
                    (i.fullDesc && i.fullDesc.toLowerCase().includes(term))
                );

                populateBuilderPalette(filterItems(MNM_DATA.EFFECTS), powerModal.palettes.effects, 'effect');
                populateBuilderPalette(filterItems(MNM_DATA.EXTRAS), powerModal.palettes.extrasUniversal, 'extra');
                populateBuilderPalette(filterItems(MNM_DATA.FLAWS), powerModal.palettes.flawsUniversal, 'flaw');
            });
        }
    }

    function populateBuilderPalette(items, container, type, options = {}) {
        const { isSpecific = false, append = false, header = null } = options;

        if (!append) container.innerHTML = "";

        if (items.length === 0) {
            if (isSpecific && !append) container.innerHTML = '<div class="empty-msg">Nenhum específico</div>';
            return;
        }

        if (header) {
            const headerEl = document.createElement('div');
            headerEl.className = 'palette-group-header';
            headerEl.textContent = header;
            container.appendChild(headerEl);
        }

        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'draggable-item';
            el.draggable = true;
            el.dataset.name = item.name;
            el.dataset.type = item.type || type;
            el.dataset.cost = item.cost;
            el.dataset.costType = item.costType || "rank";
            if (item.fullDesc) el.dataset.fullDesc = item.fullDesc;
            if (item.shortDesc) el.dataset.shortDesc = item.shortDesc;

            if (item.specificModifiers) el.dataset.specifics = JSON.stringify(item.specificModifiers);
            if (item.action) el.dataset.action = item.action;
            if (item.range) el.dataset.range = item.range;
            if (item.duration) el.dataset.duration = item.duration;

            const costDisplay = item.cost > 0 ? '+' + item.cost : item.cost;
            const typeBadge = item.costType === 'flat' ? '<span class="type-tag" style="background:rgba(255,255,255,0.1); color:#fff; border:none; margin-right:5px; font-size:0.6rem;">FIXO</span>' : '';

            el.innerHTML = `
                <span>${item.name}</span>
                <div style="display:flex; align-items:center;">
                    ${typeBadge}
                    <span class="type-tag">${costDisplay}</span>
                </div>
            `;

            el.addEventListener('dragstart', (e) => {
                const data = {
                    name: el.dataset.name,
                    type: el.dataset.type,
                    cost: parseInt(el.dataset.cost),
                    costType: el.dataset.costType,
                    fullDesc: el.dataset.fullDesc || "",
                    shortDesc: el.dataset.shortDesc || "",

                    action: el.dataset.action || "Padrão",
                    range: el.dataset.range || "Perto",
                    duration: el.dataset.duration || "Instantâneo"
                };
                if (el.dataset.specifics) data.specificModifiers = JSON.parse(el.dataset.specifics);
                e.dataTransfer.setData('application/json', JSON.stringify(data));
            });
            container.appendChild(el);
        });
    }

    function createNewBuilderPower(effectData, attemptAutoLink = false) {
        // Auto-link logic:
        // If we are attempting to auto-link (dropped via valid checks), set isLinked = true.
        // However, we should also check if there are existing cards.
        // If there are existing cards, and they are all linked, then this one MUST be linked to exist.
        // The check in the listener already ensures validity for adding. 
        // So if attemptAutoLink is true, we can safely set isLinked = true IF there are other cards.
        // If it's the FIRST card, default depends on intent. Usually false unless user specified.
        // But if user drops a second one, they want it linked.

        let shouldLink = false;
        if (attemptAutoLink && builderState.powerCards.length > 0) {
            shouldLink = true;
        }

        const newPower = {
            id: Date.now().toString(),
            name: effectData.name,
            effectBaseName: effectData.name,
            fullDesc: effectData.fullDesc,
            shortDesc: effectData.shortDesc,

            action: effectData.action,
            range: effectData.range,
            duration: effectData.duration,
            descriptors: "",
            alternateMode: "none",
            rank: 1,
            rank: 1,
            baseCost: effectData.cost,
            rank: 1,
            baseCost: effectData.cost,
            isLinked: shouldLink,
            modifiers: [],
            subEffects: []
        };
        builderState.powerCards.push(newPower);
        builderState.selectedPowerId = newPower.id;
        renderBuilderCanvas();
        updateSpecificsPalette();
    }

    function findBuilderPowerById(id, list = builderState.powerCards) {
        for (let p of list) {
            if (p.id === id) return p;
            if (p.subEffects && p.subEffects.length > 0) {
                const found = findBuilderPowerById(id, p.subEffects);
                if (found) return found;
            }
        }
        return null;
    }

    function findBuilderParentPower(subId, list = builderState.powerCards) {
        for (let p of list) {
            if (p.subEffects && p.subEffects.some(sub => sub.id === subId)) return p;
            if (p.subEffects && p.subEffects.length > 0) {
                const found = findBuilderParentPower(subId, p.subEffects);
                if (found) return found;
            }
        }
        return null;
    }

    function renderBuilderCanvas() {
        const canvas = powerModal.canvas;
        if (builderState.powerCards.length === 0) {
            canvas.classList.remove('linked-active');
            canvas.innerHTML = `
                <div class="instruction-empty">
                    Arraste um <strong>Efeito</strong> aqui para começar.<br>
                    <small>Clique em um efeito para ver modificadores específicos.</small>
                </div>`;
            powerModal.total.textContent = "0";
            if (powerModal.costLabel) powerModal.costLabel.textContent = builderState.mode === 'equipment' ? 'EP' : 'PP';
            return;
        }

        // Check for Linked Active State (All top-level cards must be linked)
        const allLinked = builderState.powerCards.length > 0 && builderState.powerCards.every(p => p.isLinked);
        if (allLinked) {
            canvas.classList.add('linked-active');
        } else {
            canvas.classList.remove('linked-active');
        }

        // Calculate grand total first
        let grandTotal = 0;
        builderState.powerCards.forEach(power => { grandTotal += calculateBuilderCost(power, false).total; });
        powerModal.total.textContent = grandTotal;
        if (powerModal.costLabel) powerModal.costLabel.textContent = builderState.mode === 'equipment' ? 'EP' : 'PP';

        // Surgical sync of cards
        const instruction = canvas.querySelector('.instruction-empty');
        if (instruction && builderState.powerCards.length > 0) instruction.remove();

        const existingCards = canvas.querySelectorAll(':scope > .power-card');
        const powerIds = builderState.powerCards.map(p => p.id);

        // 1. Remove cards that are no longer in state
        existingCards.forEach(card => {
            if (!powerIds.includes(card.dataset.id)) {
                card.remove();
            }
        });

        // 2. Add or Update cards
        builderState.powerCards.forEach((power, idx) => {
            const currentCards = canvas.querySelectorAll(':scope > .power-card');
            const existingCard = Array.from(currentCards).find(c => c.dataset.id === power.id);

            if (existingCard) {
                // Update existing
                renderBuilderPowerCard(power, false, Infinity, existingCard);
                // Move to correct position if necessary
                if (currentCards[idx] !== existingCard) {
                    canvas.insertBefore(existingCard, currentCards[idx]);
                }
            } else {
                // Create new
                const newCard = renderBuilderPowerCard(power);
                if (idx >= currentCards.length) {
                    canvas.appendChild(newCard);
                } else {
                    canvas.insertBefore(newCard, currentCards[idx]);
                }
            }
        });
    }

    function calculateBuilderCost(power, isSub = false) {
        const baseCostPerRank = power.baseCost || 0;
        let modsPerRank = 0;
        let flatMods = 0;

        if (power.modifiers) {
            power.modifiers.forEach(mod => {
                // Skip Array markers for cost calculation (handled by arrayCost)
                if (mod.name === "Efeito Alternativo" || mod.name === "Efeito Alternativo Dinâmico") return;

                const modValue = (mod.cost || 0) * (mod.rank || 1);
                if (mod.costType === 'flat') {
                    flatMods += modValue;
                } else {
                    modsPerRank += modValue;
                }
            });
        }

        let costPerRank = baseCostPerRank + modsPerRank;
        let floorApplied = false;

        // M&M 3e Rule: Minimum cost per rank is 1 PP
        if (baseCostPerRank > 0 && costPerRank < 1) {
            costPerRank = 1;
            floorApplied = true;
        }

        let effectValue = (costPerRank * (power.rank || 1)) + flatMods;

        // Array costs (added to the parent power only)
        let arrayCost = 0;
        if (!isSub && power.subEffects && power.subEffects.length > 0) {
            if (power.alternateMode === 'alternate') {
                arrayCost = power.subEffects.length * 1;
            } else if (power.alternateMode === 'dynamic') {
                arrayCost = power.subEffects.length * 2;
            }
        }

        // Sub-effects themselves don't add their cost to the total (covered by array flat cost)
        let total = isSub ? 0 : (effectValue + arrayCost);

        return {
            total: Math.max(0, total),
            effectValue: effectValue, // The raw value used for constraint comparison
            costPerRank: costPerRank,
            baseCostPerRank: baseCostPerRank,
            modsPerRank: modsPerRank,
            flatMods: flatMods,
            arrayCost: arrayCost,
            rank: power.rank || 1,
            floorApplied: floorApplied
        };
    }

    function renderBuilderPowerCard(power, isSub = false, primaryValue = Infinity, existingEl = null) {
        const el = existingEl || document.createElement('div');

        // Only add slideIn class if it's a new element
        if (!existingEl) {
            el.className = `power-card ${builderState.selectedPowerId === power.id ? 'selected' : ''} ${power.isLinked ? 'linked' : ''}`;
            el.dataset.id = power.id;
        } else {
            // Update selection state without triggering animations
            if (builderState.selectedPowerId === power.id) el.classList.add('selected');
            else el.classList.remove('selected');

            if (power.isLinked) el.classList.add('linked');
            else el.classList.remove('linked');
        }

        const costData = calculateBuilderCost(power, isSub);
        const subStyle = isSub ? 'border-left: 2px dashed rgba(255,255,255,0.2); margin-left:1.5rem; margin-top:0.5rem;' : '';

        // Constraint check: Sub-effect cannot cost more than primary effect
        const isOverCost = isSub && costData.effectValue > primaryValue;

        // Check if effect allows modifiable base cost
        const modifiableBaseCostEffects = ["Transformar", "Ilusão", "Sentido Remoto", "Ambiente"];
        const canModifyBase = modifiableBaseCostEffects.includes(power.effectBaseName);

        // Generate Math string for breakdown
        const modsSign = costData.modsPerRank >= 0 ? '+' : '';
        const flatSign = costData.flatMods >= 0 ? '+' : '';
        let baseCostDisplay = costData.baseCostPerRank;

        // If modifiable, we don't put the number in mathStr directly if we want to show input, 
        // but for the math text logic, we use the value.
        // The input will be injected into the DOM structure below.

        let mathStr = `(${costData.baseCostPerRank}${modsSign}${costData.modsPerRank}) × ${costData.rank}`;
        if (costData.floorApplied) mathStr = `(1 [Mín]) × ${costData.rank}`;
        if (costData.flatMods !== 0) mathStr += ` ${flatSign} ${costData.flatMods}`;
        if (!isSub && costData.arrayCost > 0) mathStr += ` + ${costData.arrayCost} [Array]`;

        const warningBadge = isOverCost ? `<span style="background:var(--danger); color:#fff; font-size:0.6rem; padding:1px 4px; border-radius:3px; margin-right:5px; font-weight:bold;">ALERTA: Custo > Primário</span>` : '';

        // If existingEl, we only update parts that changed
        if (existingEl) {
            const nameInp = el.querySelector('.power-name-input');
            if (nameInp && nameInp.value !== power.name) nameInp.value = power.name;

            // Handle Base Cost Input Update if it exists
            const baseCostInp = el.querySelector('.base-cost-input');
            if (baseCostInp && parseInt(baseCostInp.value) !== power.baseCost) {
                baseCostInp.value = power.baseCost;
            }

            const costBadge = el.querySelector('.cost-badge');
            if (costBadge) {
                const newText = isSub ? costData.effectValue + ' *' : costData.total + ' ' + (builderState.mode === 'equipment' ? 'EP' : 'PP');
                if (costBadge.textContent !== newText) costBadge.textContent = newText;
            }

            const mathEl = el.querySelector('small[style*="font-size:0.6rem"]');
            if (mathEl) {
                const newMath = isSub ? 'Valor: ' + costData.effectValue : mathStr;
                if (mathEl.textContent !== newMath) mathEl.textContent = newMath;
            }

            // Update Descriptions and Base Name
            const baseNameSpan = el.querySelector('.expandable-description span[style*="font-weight:bold"]');
            if (baseNameSpan && baseNameSpan.textContent !== power.effectBaseName) baseNameSpan.textContent = power.effectBaseName;

            const shortDescEl = el.querySelector('.short-desc');
            const cleanShort = power.shortDesc || power.fullDesc || "Efeito base.";
            // We use simple content check or just update. Since it has inner HTML structure sometimes, careful.
            // But here the short-desc mostly has text + small. 
            // Let's reconstruct the inner HTML to be safe and consistent with initial render.
            // Using a simple check to avoid unnecessary DOM thrashing if identical.
            // The initial render is: ${cleanShort} <small>...</small>
            // We can just update the first text node if we want to be fancy, or just rewrite. Rewriting is safer.
            const newShortHTML = `${cleanShort}<small style="color:var(--primary); display:block; margin-top:4px; font-size:0.7rem;">(Clique para ver regras)</small>`;
            // Normalize for comparison
            if (shortDescEl && shortDescEl.innerHTML.replace(/\s+/g, ' ').trim() !== newShortHTML.replace(/\s+/g, ' ').trim()) {
                shortDescEl.innerHTML = newShortHTML;
            }

            const longDescEl = el.querySelector('.long-desc');
            const cleanLong = power.fullDesc || "Detalhes não disponíveis.";
            if (longDescEl && longDescEl.textContent !== cleanLong) longDescEl.textContent = cleanLong;

            const rankInp = el.querySelector('input[type="number"]'); // First number input is rank
            if (rankInp && parseInt(rankInp.value) !== power.rank) rankInp.value = power.rank;

            const tagContainer = el.querySelector('.tag-input-container');
            if (tagContainer) {
                // Determine valid tags
                const tags = power.descriptors ? power.descriptors.split(',').map(s => s.trim()).filter(s => s) : [];

                // We recreate chips to ensure sync. Ideally we'd diff, but full replace is safer for now.
                // Note: We're inside the update block, so no 'updateTagsUI' scope available. 
                // We must inline the logic or rely on the HTML being stable.
                const existingTags = tagContainer.querySelectorAll('.tag-chip');
                existingTags.forEach(t => t.remove());

                const tagInput = tagContainer.querySelector('.tag-input-field');

                tags.forEach((tag, idx) => {
                    const chip = document.createElement('div');
                    chip.className = 'tag-chip';
                    chip.innerHTML = `
                        <span>${tag}</span>
                        <span class="tag-chip-delete" data-index="${idx}">&times;</span>
                    `;
                    chip.querySelector('.tag-chip-delete').onclick = (e) => {
                        e.stopPropagation();
                        // We need to modify the parent power object, which is 'power' here.
                        tags.splice(idx, 1);
                        power.descriptors = tags.join(', ');
                        // Trigger re-render to persist
                        renderBuilderCanvas();
                    };
                    tagContainer.insertBefore(chip, tagInput);
                });
            }

            // Handle sub-effects container if they exist
            if (power.alternateMode !== 'none') {
                let subsContainer = el.querySelector('.sub-effects-container');

                // Dynamically create section if missing
                if (!subsContainer) {
                    const cardBody = el.querySelector('.card-body');
                    if (cardBody) {
                        const altSection = document.createElement('div');
                        altSection.className = 'alternate-effects-section';
                        altSection.style.cssText = "margin-top:0.75rem; border-top:1px solid rgba(255,255,255,0.1); padding-top:0.5rem;";
                        altSection.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.3rem;">
                                 <span style="font-size:0.7rem; font-weight:bold; color:#666;">SUB-EFEITOS</span>
                                 <button class="add-alt-btn add-btn" style="width:24px; height:24px; font-size:1rem; padding:0;">+</button>
                            </div>
                            <div style="font-style:italic; font-size:0.7rem; color:#aaa; margin-bottom:5px;">Arraste um efeito alternativo aqui</div>
                            <div class="sub-effects-container"></div>
                        `;

                        altSection.querySelector('.add-alt-btn').onclick = (e) => {
                            e.stopPropagation();
                            const subPower = {
                                id: Date.now().toString() + "_sub" + Math.random(),
                                name: "Efeito Alternativo",
                                effectBaseName: "Indefinido",
                                fullDesc: "Arraste um efeito aqui para definir.",
                                shortDesc: "Descrição curta.",

                                descriptors: "",
                                alternateMode: "none",
                                rank: power.rank,
                                baseCost: 0,
                                modifiers: [],
                                subEffects: []
                            };
                            power.subEffects.push(subPower);
                            renderBuilderCanvas();
                            updateSpecificsPalette();
                        };

                        cardBody.appendChild(altSection);
                        subsContainer = altSection.querySelector('.sub-effects-container');
                    }
                }

                if (subsContainer) {
                    // Check if sub-effects count changed
                    if (subsContainer.children.length !== (power.subEffects || []).length) {
                        subsContainer.innerHTML = '';
                        (power.subEffects || []).forEach(sub => {
                            subsContainer.appendChild(renderBuilderPowerCard(sub, true, costData.effectValue));
                        });
                    } else {
                        // Update existing sub-cards
                        (power.subEffects || []).forEach((sub, sidx) => {
                            renderBuilderPowerCard(sub, true, costData.effectValue, subsContainer.children[sidx]);
                        });
                    }
                }
            } else {
                // If mode is none, remove section if it exists
                const altSection = el.querySelector('.alternate-effects-section');
                if (altSection) altSection.remove();
            }

            // Re-render modifiers only if changed (simpler for now as they are small)
            const modsArea = el.querySelector('.modifiers-area');
            if (modsArea) {
                // Check if modifiers count changed or content changed (simple check)
                const currentTags = modsArea.querySelectorAll('.mod-tag').length;
                if (currentTags !== power.modifiers.length) {
                    renderModifiers(modsArea, power);
                } else {
                    // Update existing tags
                    power.modifiers.forEach((mod, midx) => {
                        const tag = modsArea.children[midx];
                        if (tag) {
                            const rankSpan = tag.querySelector('span[style*="margin:0 4px"]');
                            if (rankSpan) rankSpan.textContent = mod.rank;
                        }
                    });
                }
            }

            return el;
        }

        // INITIAL RENDER
        el.innerHTML = `
            <div class="card-header" style="${subStyle}">
                <div style="display:flex; align-items:center; gap:0.5rem; flex:1;">
                    ${isSub ? '<span style="color:#666; font-size:1.2rem;">↳</span>' : ''}
                    <input type="text" class="power-name-input" value="${power.name}" placeholder="Nome do Efeito">
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end;">
                    <div style="display:flex; align-items:center; gap:0.5rem;">
                        ${power.isLinked ? '<span class="linked-tag">LIGADO</span>' : ''}
                        ${warningBadge}
                        <span class="cost-badge" style="${isSub ? 'background:#555;' : ''}">${isSub ? costData.effectValue + ' *' : costData.total + ' ' + (builderState.mode === 'equipment' ? 'EP' : 'PP')}</span>
                        <button class="remove-effect-btn">&times;</button>
                    </div>
                    <small style="font-size:0.6rem; color:rgba(255,255,255,0.3); margin-top:2px;">${isSub ? 'Valor: ' + costData.effectValue : mathStr}${!isSub && builderState.mode === 'equipment' ? ' [EP]' : ''}</small>
                </div>
            </div>
            <div class="card-body">
                <div class="stats-header" style="display:flex; justify-content:space-between; background:rgba(255,255,255,0.05); padding:4px; margin-bottom:5px; border-radius:3px; font-size:0.65rem; color:#aaa;">
                    <div><strong style="color:#ccc;">Ação:</strong> ${power.action || "Padrão"}</div>
                    <div><strong style="color:#ccc;">Alcance:</strong> ${power.range || "Perto"}</div>
                    <div><strong style="color:#ccc;">Duração:</strong> ${power.duration || "Instantâneo"}</div>
                    <div><strong style="color:#ccc;">Custo:</strong> ${costData.baseCostPerRank}/grau</div>
                </div>
                <div class="expandable-description" onclick="this.classList.toggle('expanded')" style="background: rgba(0,0,0,0.3); padding: 0.5rem; border-radius: 4px; border-left: 3px solid var(--accent); margin-bottom: 0.5rem;">
                    <span style="font-size: 0.65rem; color: rgba(255,255,255,0.4); text-transform: uppercase; font-weight:bold;">${power.effectBaseName}</span>
                    <div class="short-desc" style="font-size: 0.8rem; color: #ccc; margin-top: 0.1rem; line-height: 1.3;">
                        ${power.shortDesc || power.fullDesc || "Efeito base."}
                        <small style="color:var(--primary); display:block; margin-top:4px; font-size:0.7rem;">(Clique para ver regras)</small>
                    </div>
                    <div class="long-desc" style="display:none; font-size: 0.8rem; color: #ccc; margin-top: 0.5rem; line-height: 1.4; border-top:1px solid rgba(255,255,255,0.1); padding-top:0.5rem; white-space: pre-wrap;">${power.fullDesc || "Detalhes não disponíveis."}</div>
                </div>

                <div class="builder-grid" style="display:grid; grid-template-columns: 1fr 1fr; gap:0.5rem;">
                    <div class="input-group">
                        <label style="font-size:0.7rem; color:#888;">Descritores</label>
                        <div class="tag-input-container">
                            <!-- Tags will be injected here -->
                            <input type="text" class="tag-input-field" placeholder="Adicionar tag..." style="min-width: 60px;">
                        </div>
                    </div>
                    <div class="input-group">
                        <label style="font-size:0.7rem; color:#888;">Graduação</label>
                        <input type="number" value="${power.rank}" min="1" style="font-size:0.8rem; padding:4px 8px;">
                    </div>
                </div>
                
                ${canModifyBase ? `
                <div class="input-group" style="margin-top:0.5rem;">
                     <label style="font-size:0.7rem; color:#888;">Custo Base (por graduação)</label>
                     <input type="number" class="base-cost-input" value="${power.baseCost}" min="1" style="font-size:0.8rem; padding:4px 8px;">
                </div>
                ` : ''}

                ${!isSub ? `
                <div class="input-group" style="margin-top:0.5rem;">
                    <label style="font-size:0.7rem; color:#888;">Modo de Efeito</label>
                    <div style="display:flex; gap:10px; align-items:center;">
                        <select class="alt-mode-select" style="font-size:0.8rem; padding:4px 8px; flex:1;">
                            <option value="none" ${power.alternateMode === 'none' ? 'selected' : ''}>Normal</option>
                            <option value="alternate" ${power.alternateMode === 'alternate' ? 'selected' : ''}>Alternativo</option>
                            <option value="dynamic" ${power.alternateMode === 'dynamic' ? 'selected' : ''}>Dinâmico</option>
                        </select>
                        <div style="display:flex; align-items:center; gap:5px;">
                             <input type="checkbox" id="linked-${power.id}" class="linked-checkbox" ${power.isLinked ? 'checked' : ''} style="accent-color: black;">
                             <label for="linked-${power.id}" style="font-size:0.7rem; color:#ccc; cursor:pointer;">Ligado</label>
                        </div>
                    </div>
                </div>
                ` : ''}

                <div class="modifiers-area" style="margin-top:0.5rem;"></div>

                ${power.alternateMode !== 'none' ? `
                    <div class="alternate-effects-section" style="margin-top:0.75rem; border-top:1px solid rgba(255,255,255,0.1); padding-top:0.5rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.3rem;">
                             <span style="font-size:0.7rem; font-weight:bold; color:#666;">SUB-EFEITOS</span>
                             <button class="add-alt-btn add-btn" style="width:24px; height:24px; font-size:1rem; padding:0;">+</button>
                        </div>
                        <div style="font-style:italic; font-size:0.7rem; color:#aaa; margin-bottom:5px;">Arraste um efeito alternativo aqui</div>
                        <div class="sub-effects-container"></div>
                    </div>
                ` : ''}
            </div>
        `;

        // Inner function to render modifiers
        function renderModifiers(container, p) {
            container.innerHTML = '';
            if (p.modifiers.length === 0) {
                container.innerHTML = '<span style="color:rgba(255,255,255,0.1); font-size:0.7rem;">Arraste modificadores aqui</span>';
            } else {
                p.modifiers.forEach((mod, idx) => {
                    const modTag = document.createElement('div');
                    modTag.className = `mod-tag ${mod.type}`;
                    const fixoTag = mod.costType === 'flat' ? '<small style="opacity:0.5; margin-right:3px;">[F]</small>' : '';
                    modTag.innerHTML = `
                        <span style="display:flex; align-items:center;">
                            ${fixoTag}${mod.name} <small style="margin-left:3px; opacity:0.6;">(${mod.cost})</small>
                        </span>
                        <div style="display:flex; align-items:center; background:rgba(0,0,0,0.2); border-radius:3px; padding:0 3px;">
                            <button style="border:none; background:none; color:#fff; cursor:pointer;" class="rank-minus">-</button>
                            <span style="font-size:0.7rem; font-weight:bold; margin:0 4px;">${mod.rank}</span>
                            <button style="border:none; background:none; color:#fff; cursor:pointer;" class="rank-plus">+</button>
                        </div>
                        <button class="close-btn">&times;</button>
                    `;
                    modTag.querySelector('.rank-minus').onclick = () => { if (mod.rank > 1) { mod.rank--; renderBuilderCanvas(); } };
                    modTag.querySelector('.rank-plus').onclick = () => { mod.rank++; renderBuilderCanvas(); };
                    modTag.querySelector('.close-btn').onclick = () => { p.modifiers.splice(idx, 1); renderBuilderCanvas(); };
                    container.appendChild(modTag);
                });
            }
        }

        renderModifiers(el.querySelector('.modifiers-area'), power);

        // Event Listeners for inputs (Initial setup only)
        const nameInput = el.querySelector('.power-name-input');
        nameInput.oninput = () => { power.name = nameInput.value; renderBuilderCanvas(); };

        // Tag Input Logic
        const tagContainer = el.querySelector('.tag-input-container');
        const tagInput = el.querySelector('.tag-input-field');

        function updateTagsUI() {
            // clear existing tags (except input)
            const existingTags = tagContainer.querySelectorAll('.tag-chip');
            existingTags.forEach(t => t.remove());

            const tags = power.descriptors ? power.descriptors.split(',').map(s => s.trim()).filter(s => s) : [];

            tags.forEach((tag, idx) => {
                const chip = document.createElement('div');
                chip.className = 'tag-chip';
                chip.innerHTML = `
                    <span>${tag}</span>
                    <span class="tag-chip-delete" data-index="${idx}">&times;</span>
                `;

                chip.querySelector('.tag-chip-delete').onclick = (e) => {
                    e.stopPropagation();
                    tags.splice(idx, 1);
                    power.descriptors = tags.join(', ');
                    updateTagsUI();
                    // renderBuilderCanvas(); // Optional: trigger full save/render if needed, but UI update is sufficient for local state
                };

                tagContainer.insertBefore(chip, tagInput);
            });
        }

        if (tagInput) {
            updateTagsUI();

            tagInput.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const val = tagInput.value.trim();
                    if (val) {
                        const currentTags = power.descriptors ? power.descriptors.split(',').map(s => s.trim()).filter(s => s) : [];
                        currentTags.push(val);
                        power.descriptors = currentTags.join(', ');
                        tagInput.value = '';
                        updateTagsUI();
                    }
                } else if (e.key === 'Backspace' && tagInput.value === '') {
                    const currentTags = power.descriptors ? power.descriptors.split(',').map(s => s.trim()).filter(s => s) : [];
                    if (currentTags.length > 0) {
                        currentTags.pop();
                        power.descriptors = currentTags.join(', ');
                        updateTagsUI();
                    }
                }
            };

            // Allow focus on container to focus input
            tagContainer.onclick = () => tagInput.focus();

            // Save on blur just in case (optional, but good for persistence if they click away)
            tagInput.onblur = () => {
                const val = tagInput.value.trim();
                if (val) {
                    const currentTags = power.descriptors ? power.descriptors.split(',').map(s => s.trim()).filter(s => s) : [];
                    currentTags.push(val);
                    power.descriptors = currentTags.join(', ');
                    tagInput.value = '';
                    updateTagsUI();
                }
                renderBuilderCanvas(); // Trigger full sync on blur
            };
        }

        const rankInput = el.querySelector('input[type="number"]');
        rankInput.oninput = () => { power.rank = parseInt(rankInput.value) || 1; renderBuilderCanvas(); };

        const baseCostInput = el.querySelector('.base-cost-input');
        if (baseCostInput) {
            baseCostInput.oninput = () => { power.baseCost = parseInt(baseCostInput.value) || 1; renderBuilderCanvas(); };
        }

        const removeBtn = el.querySelector('.remove-effect-btn');
        removeBtn.onclick = (e) => { e.stopPropagation(); removeBuilderPower(power.id); };

        const altSelect = el.querySelector('.alt-mode-select');
        if (altSelect) {
            altSelect.onchange = () => {
                const newMode = altSelect.value;
                power.alternateMode = newMode;

                // Remove existing Alternate Effect markers
                power.modifiers = power.modifiers.filter(m => m.name !== "Efeito Alternativo" && m.name !== "Efeito Alternativo Dinâmico");

                // Add new marker
                if (newMode === 'alternate') {
                    power.modifiers.push({ name: "Efeito Alternativo", cost: 1, type: "extra", costType: "flat", rank: 1 });
                } else if (newMode === 'dynamic') {
                    power.modifiers.push({ name: "Efeito Alternativo Dinâmico", cost: 2, type: "extra", costType: "flat", rank: 1 });
                }

                if (power.alternateMode === 'none') {
                    power.subEffects = [];
                } else {
                    // Add default placeholder if switching TO alternate/dynamic and no sub-effects exist
                    if (power.subEffects.length === 0) {
                        const subPower = {
                            id: Date.now().toString() + "_sub" + Math.random(),
                            name: "Efeito Alternativo",
                            effectBaseName: "Indefinido",
                            fullDesc: "Arraste um efeito aqui para definir.",
                            shortDesc: "Descrição curta.",

                            descriptors: "",
                            alternateMode: "none",
                            rank: power.rank,
                            baseCost: 0,
                            modifiers: [],
                            subEffects: []
                        };
                        power.subEffects.push(subPower);
                    }
                }

                renderBuilderCanvas();
            };
        }

        const linkedCheckbox = el.querySelector('.linked-checkbox');
        if (linkedCheckbox) {
            linkedCheckbox.onchange = (e) => {
                power.isLinked = e.target.checked;
                renderBuilderCanvas();
            };
        }



        const addAltBtn = el.querySelector('.add-alt-btn');
        if (addAltBtn) {
            addAltBtn.onclick = (e) => {
                e.stopPropagation();
                const subPower = {
                    id: Date.now().toString() + "_sub" + Math.random(),
                    name: "Efeito Alternativo",
                    effectBaseName: "Indefinido",
                    fullDesc: "Arraste um efeito aqui para definir.",
                    descriptors: "",
                    alternateMode: "none",
                    rank: power.rank,
                    baseCost: 0,
                    modifiers: [],
                    subEffects: []
                };
                power.subEffects.push(subPower);
                renderBuilderCanvas();
                updateSpecificsPalette();
            };
        }

        // Selection handling
        el.onclick = (e) => {
            if (!e.target.closest('button') && !e.target.closest('input') && !e.target.closest('select')) {
                e.stopPropagation();
                if (builderState.selectedPowerId === power.id) {
                    builderState.selectedPowerId = null;
                } else {
                    builderState.selectedPowerId = power.id;
                }
                renderBuilderCanvas();
                updateSpecificsPalette();
            }
        };

        // Sub Effects container
        if (power.alternateMode !== 'none' && power.subEffects) {
            const subsContainer = el.querySelector('.sub-effects-container');
            power.subEffects.forEach(sub => {
                subsContainer.appendChild(renderBuilderPowerCard(sub, true, costData.effectValue));
            });
        }

        // Setup individual card as a drop zone
        el.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('drag-over-item'); });
        el.addEventListener('dragleave', () => el.classList.remove('drag-over-item'));
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            el.classList.remove('drag-over-item');
            try {
                const data = JSON.parse(e.dataTransfer.getData('application/json'));
                if (data.type === 'effect') {
                    if (power.effectBaseName === 'Indefinido') {
                        power.name = data.name;
                        power.effectBaseName = data.name;
                        power.fullDesc = data.fullDesc;
                        power.shortDesc = data.shortDesc;
                        power.baseCost = data.cost;
                    } else {
                        const parent = findBuilderParentPower(power.id);
                        const targetArray = parent ? parent.subEffects : power.subEffects;
                        const rootPower = parent ? parent : power;
                        // Do NOT set alternateMode here; only append sub-effect if already alternate/dynamic
                        if (rootPower.alternateMode !== 'none') {
                            const subPower = {
                                id: Date.now().toString() + "_sub" + Math.random(),
                                name: data.name,
                                effectBaseName: data.name,
                                fullDesc: data.fullDesc,
                                shortDesc: data.shortDesc,
                                descriptors: "",
                                alternateMode: "none",
                                rank: rootPower.rank,
                                baseCost: data.cost,
                                modifiers: [],
                                subEffects: []
                            };
                            targetArray.push(subPower);
                        }
                    }
                    renderBuilderCanvas();
                    updateSpecificsPalette();
                } else if (data.type === 'extra' || data.type === 'flaw') {
                    // Check for Array/Alternate Effect Modifiers
                    if (data.name === "Efeito Alternativo" || data.name === "Efeito Alternativo Dinâmico") {
                        if (power.alternateMode === 'none') {
                            power.alternateMode = (data.name === "Efeito Alternativo Dinâmico") ? 'dynamic' : 'alternate';
                            // Also update the alt-mode-select dropdown if present
                            const altSelect = el.querySelector('.alt-mode-select');
                            if (altSelect) {
                                altSelect.value = power.alternateMode;
                            }
                        }
                        // Add a blank placeholder sub-effect
                        const subPower = {
                            id: Date.now().toString() + "_sub" + Math.random(),
                            name: "Efeito Alternativo",
                            effectBaseName: "Indefinido",
                            fullDesc: "Arraste um efeito aqui para definir.",
                            shortDesc: "Descrição curta.",
                            descriptors: "",
                            alternateMode: "none",
                            rank: power.rank,
                            baseCost: 0,
                            modifiers: [],
                            subEffects: []
                        };
                        power.subEffects.push(subPower);

                        // Add to modifiers list for visibility
                        power.modifiers.push({
                            name: data.name,
                            cost: data.cost,
                            type: data.type,
                            costType: data.costType || 'flat',
                            rank: 1
                        });
                    } else {
                        // Normal Modifier
                        power.modifiers.push({
                            name: data.name,
                            cost: data.cost,
                            type: data.type,
                            costType: data.costType || 'rank',
                            rank: 1
                        });
                    }
                    renderBuilderCanvas();
                }
            } catch (err) { }
        });

        return el;
    }

    function removeBuilderPower(powerId) {
        const idx = builderState.powerCards.findIndex(p => p.id === powerId);
        if (idx !== -1) builderState.powerCards.splice(idx, 1);
        else {
            const parent = findBuilderParentPower(powerId);
            if (parent) {
                const subIdx = parent.subEffects.findIndex(p => p.id === powerId);
                if (subIdx !== -1) parent.subEffects.splice(subIdx, 1);
            }
        }
        if (builderState.selectedPowerId === powerId) builderState.selectedPowerId = null;
        renderBuilderCanvas();
        updateSpecificsPalette();
    }

    function updateSpecificsPalette() {
        if (builderState.powerCards.length === 0) {
            powerModal.palettes.extrasSpecific.innerHTML = '<div class="empty-msg">Arraste um efeito</div>';
            powerModal.palettes.flawsSpecific.innerHTML = '<div class="empty-msg">Arraste um efeito</div>';
            return;
        }

        powerModal.palettes.extrasSpecific.innerHTML = "";
        powerModal.palettes.flawsSpecific.innerHTML = "";

        // Collect all distinct effects in the builder (including sub-effects)
        const allEffects = [];
        function collect(list) {
            list.forEach(p => {
                allEffects.push(p);
                if (p.subEffects) collect(p.subEffects);
            });
        }
        collect(builderState.powerCards);

        let foundAny = false;
        allEffects.forEach((power, index) => {
            const baseDef = MNM_DATA.EFFECTS.find(e => e.name === power.effectBaseName);
            if (baseDef && baseDef.specificModifiers && baseDef.specificModifiers.length > 0) {
                const extras = baseDef.specificModifiers.filter(m => m.type === 'extra');
                const flaws = baseDef.specificModifiers.filter(m => m.type === 'flaw');

                if (extras.length > 0) {
                    populateBuilderPalette(extras, powerModal.palettes.extrasSpecific, 'extra', {
                        isSpecific: true,
                        append: true,
                        header: power.name || power.effectBaseName
                    });
                    foundAny = true;
                }

                if (flaws.length > 0) {
                    populateBuilderPalette(flaws, powerModal.palettes.flawsSpecific, 'flaw', {
                        isSpecific: true,
                        append: true,
                        header: power.name || power.effectBaseName
                    });
                    foundAny = true;
                }
            }
        });

        if (!foundAny) {
            powerModal.palettes.extrasSpecific.innerHTML = '<div class="empty-msg">Sem específicos</div>';
            powerModal.palettes.flawsSpecific.innerHTML = '<div class="empty-msg">Sem específicos</div>';
        }
    }

    let powerBuilderInitialized = false;

    function openPowerBuilder(initialState = null, mode = 'power') {
        if (!powerBuilderInitialized) {
            populateBuilderPalette(MNM_DATA.EFFECTS, powerModal.palettes.effects, 'effect');
            populateBuilderPalette(MNM_DATA.EXTRAS, powerModal.palettes.extrasUniversal, 'extra');
            populateBuilderPalette(MNM_DATA.FLAWS, powerModal.palettes.flawsUniversal, 'flaw');
            powerBuilderInitialized = true;
        }

        editingPowerTab = null;
        editingEquipCard = null;
        builderState.mode = mode;

        // Update UI based on mode
        if (powerModal.title) {
            powerModal.title.textContent = mode === 'equipment' ? 'Construtor de Equipamento' : 'Construtor de Poder Visual';
        }
        if (powerModal.costLabel) {
            powerModal.costLabel.textContent = mode === 'equipment' ? 'EP' : 'PP';
        }

        if (initialState) {
            try {
                // If it's a DOM element (tab or card being edited)
                if (initialState instanceof HTMLElement) {
                    if (mode === 'power') editingPowerTab = initialState;
                    else editingEquipCard = initialState;

                    const stateStr = initialState.dataset.state;
                    if (stateStr) {
                        const parsed = JSON.parse(stateStr);
                        builderState.powerCards = parsed.powerCards || [];
                    }
                } else {
                    // Direct state object (rare)
                    const data = typeof initialState === 'string' ? JSON.parse(initialState) : initialState;
                    builderState.powerCards = data.powerCards || [];
                }
            } catch (err) {
                builderState.powerCards = [];
            }
        } else {
            builderState.powerCards = [];
        }



        builderState.selectedPowerId = null;
        renderBuilderCanvas();
        updateSpecificsPalette();
        powerModal.overlay.classList.add('active');
    }

    function closePowerBuilder() {
        powerModal.overlay.classList.remove('active');
    }

    function confirmPower() {
        if (builderState.powerCards.length === 0) {
            alert('Adicione pelo menos um efeito antes de confirmar.');
            return;
        }

        // Calculate total cost
        let totalCost = 0;
        builderState.powerCards.forEach(p => { totalCost += calculateBuilderCost(p, false).total; });

        // Generate name from first effect
        const primaryPower = builderState.powerCards[0];
        const powerName = primaryPower.name || "Novo " + (builderState.mode === 'equipment' ? 'Equipamento' : 'Poder');

        // Generate description
        let descParts = [];
        builderState.powerCards.forEach(p => {
            let line = `${p.effectBaseName} ${p.rank}`;
            if (p.modifiers.length > 0) {
                const modNames = p.modifiers.map(m => m.name + (m.rank > 1 ? ` ${m.rank}` : '')).join(', ');
                line += ` (${modNames})`;
            }
            if (p.descriptors) line += ` [${p.descriptors}]`;
            descParts.push(line);
        });
        const powerDesc = descParts.join('; ');

        // Serialize state for persistence
        const stateData = {
            powerCards: builderState.powerCards
        };

        const resultData = {
            name: powerName,
            desc: powerDesc,
            cost: totalCost,
            rank: primaryPower.rank || 1, // Add Rank
            state: stateData
        };

        if (builderState.mode === 'power') {
            if (editingPowerTab) {
                // Update existing power tab
                editingPowerTab.dataset.name = resultData.name;
                editingPowerTab.dataset.desc = resultData.desc;
                editingPowerTab.dataset.cost = resultData.cost;
                editingPowerTab.dataset.rank = resultData.rank; // Update Rank
                editingPowerTab.dataset.state = JSON.stringify(resultData.state);

                const nameEl = editingPowerTab.querySelector('.tab-name');
                if (nameEl) nameEl.textContent = resultData.name;

                const costEl = editingPowerTab.querySelector('.tab-cost');
                if (costEl) costEl.textContent = `${resultData.cost} PP`;

                fullUpdate();
                selectPower(editingPowerTab); // Re-render content pane
            } else {
                addPower(resultData);
            }
        } else {
            // Equipment Mode
            if (editingEquipCard) {
                editingEquipCard.querySelector('.power-name').value = resultData.name;
                editingEquipCard.querySelector('.power-desc').value = resultData.desc;
                editingEquipCard.querySelector('.power-cost').value = resultData.cost;
                editingEquipCard.dataset.state = JSON.stringify(resultData.state);
                fullUpdate();
            } else {
                addEquipment(resultData);
            }
        }

        closePowerBuilder();
    }

    // --- Equipment Builder Logic Removed (Now using Power Builder) ---

    // --- Tab Navigation ---
    function initTabs() {
        document.querySelectorAll('.tab-nav').forEach(nav => {
            nav.querySelectorAll('.tab-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const tabId = btn.dataset.tab;
                    const container = btn.closest('.tab-container');

                    // Deactivate all tabs in this container
                    container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                    container.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

                    // Activate clicked tab
                    btn.classList.add('active');
                    const content = container.querySelector(`#tab-${tabId}`);
                    if (content) content.classList.add('active');
                });
            });
        });
    }

    // --- Init ---
    initPowerBuilder();
    initTabs(); // Initialize Tabs


    // Global Listeners for static inputs
    document.querySelectorAll('input, textarea').forEach(el => {
        el.addEventListener('input', fullUpdate);
        el.addEventListener('change', fullUpdate);
    });

    // Buttons (with null checks)
    if (elements.addSkillBtn) {
        elements.addSkillBtn.addEventListener('click', () => openSkillBuilder());
    }
    if (elements.addAdvBtn) {
        elements.addAdvBtn.addEventListener('click', () => openAdvantageBuilder());
    }
    if (elements.addPowerBtn) {
        elements.addPowerBtn.addEventListener('click', () => openPowerBuilder(null));
    }
    if (elements.addEquipBtn) {
        elements.addEquipBtn.addEventListener('click', () => openPowerBuilder(null, 'equipment'));
    }
    if (elements.saveBtn) {
        elements.saveBtn.addEventListener('click', saveData);
    }
    if (elements.resetBtn) {
        elements.resetBtn.addEventListener('click', resetData);
    }

    // Initial Load
    loadData();

    // --- Dice Roller Logic ---
    const rollPopup = {
        el: document.getElementById('roll-popup'),
        title: document.getElementById('roll-title'),
        value: document.getElementById('roll-value'),
        detail: document.getElementById('roll-detail'),
        timeout: null
    };

    function rollD20() {
        return Math.floor(Math.random() * 20) + 1;
    }

    function showDiceResult(label, mod) {
        const roll = rollD20();
        const total = roll + mod;

        // Update Content
        rollPopup.title.textContent = label;
        rollPopup.value.textContent = total;

        const operator = mod >= 0 ? '+' : '';
        rollPopup.detail.textContent = `d20 (${roll}) ${operator} ${mod}`;

        // Show Popup
        rollPopup.el.classList.add('active');

        // Animation reset
        rollPopup.el.style.animation = 'none';
        rollPopup.el.offsetHeight; /* trigger reflow */
        rollPopup.el.style.animation = null;

        // Auto Hide
        if (rollPopup.timeout) clearTimeout(rollPopup.timeout);
        rollPopup.timeout = setTimeout(() => {
            rollPopup.el.classList.remove('active');
        }, 4000);
    }

    // Attach Listeners to Attribute Roll Buttons
    document.querySelectorAll('.stat-row .roll-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const row = btn.parentElement;
            const input = row.querySelector('.ability-input');
            const mod = parseInt(input.value) || 0;
            const label = btn.dataset.label;
            showDiceResult(label, mod);
        });
    });

    // Validates Defenses Roll
    document.querySelectorAll('.defense-row .roll-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const row = btn.closest('.defense-row');
            const totalSpan = row.querySelector('.total');
            const mod = parseInt(totalSpan.textContent) || 0;
            const label = btn.dataset.label;
            showDiceResult(label, mod);
        });
    });

    // Validate Initiative Roll
    // Validate Initiative Roll
    document.getElementById('initiative-display').addEventListener('click', () => {
        const el = document.getElementById('initiative-display');
        const modText = el.textContent.replace('+', ''); // Remove + sign
        const mod = parseInt(modText) || 0;
        showDiceResult('INICIATIVA', mod);
    });

    // Validate Toughness Roll
    const toughBtn = document.getElementById('def-tough-btn');
    if (toughBtn) {
        toughBtn.addEventListener('click', () => {
            const mod = parseInt(toughBtn.textContent) || 0;
            showDiceResult('RESISTÊNCIA', mod);
        });
    }

    // Attach Listeners to Static Skill Roll Buttons
    document.querySelectorAll('.static-skill .roll-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const row = btn.closest('.skill-row');
            const totalSpan = row.querySelector('.skill-total');
            const mod = parseInt(totalSpan.textContent) || 0;
            const label = btn.dataset.label;
            showDiceResult(label, mod);
        });
    });


    // --- Library & Sidebar Logic ---
    const LIBRARY_KEY = 'mnm_hero_library';

    async function loadLibrary() {
        if (window.electronAPI && window.electronAPI.getLibrary) {
            return await window.electronAPI.getLibrary();
        } else {
            // Fallback for browser testing
            const json = localStorage.getItem(LIBRARY_KEY);
            return json ? JSON.parse(json) : [];
        }
    }

    async function saveToLibrary(charData) {
        // Ensure name
        const name = (charData.meta && charData.meta.heroName) || "Herói Sem Nome";
        charData.id = charData.id || Date.now().toString();
        charData.lastModified = Date.now();

        if (window.electronAPI && window.electronAPI.saveToLibrary) {
            try {
                console.log("Attempting to save to library via electronAPI:", name);
                const result = await window.electronAPI.saveToLibrary(name, charData);
                console.log("Save result:", result);
                renderSidebar();
                alert("Salvo em: " + (result.fullPath || result.filename));
            } catch (err) {
                console.error("Failed to save to library via electronAPI:", err);
                alert("Erro ao salvar arquivo: " + err.message);
            }
        } else {
            // Fallback
            const lib = await loadLibrary();
            const existingIdx = lib.findIndex(c => c.id === charData.id);

            if (existingIdx >= 0) {
                lib[existingIdx] = charData;
            } else {
                lib.push(charData);
            }

            localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
            renderSidebar();
            alert("Salvo na biblioteca (Navegador)!");
        }
    }

    async function deleteFromLibrary(filenameOrId) {
        if (!confirm("Tem certeza que deseja apagar este herói da biblioteca?")) return;

        if (window.electronAPI && window.electronAPI.deleteFromLibrary) {
            // In File mode, we pass the filename
            const success = await window.electronAPI.deleteFromLibrary(filenameOrId);
            if (success) {
                renderSidebar();
            } else {
                alert("Erro ao excluir arquivo.");
            }
        } else {
            // Fallback (filenameOrId is id here)
            let lib = await loadLibrary();
            lib = lib.filter(c => c.id !== filenameOrId);
            localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
            renderSidebar();
        }
    }

    async function renderSidebar() {
        const list = document.getElementById('characterList');
        if (!list) return;

        const filter = (document.getElementById('sidebarSearch')?.value || '').toLowerCase();
        let lib = [];
        try {
            lib = await loadLibrary();
        } catch (e) {
            console.error("Failed to load library", e);
        }

        list.innerHTML = '';

        lib.filter(c => {
            const name = c.meta?.heroName || "Sem Nome";
            const real = c.meta?.realName || "";
            return name.toLowerCase().includes(filter) || real.toLowerCase().includes(filter);
        }).sort((a, b) => b.lastModified - a.lastModified)
            .forEach(char => {
                const item = document.createElement('div');
                item.className = 'char-item';

                const name = char.meta?.heroName || "Herói Sem Nome";
                const level = char.meta?.powerLevel || 10;
                // Identify by filename in file-mode, or ID in browser-mode
                const identifier = char.filename || char.id;

                item.innerHTML = `
                <div class="char-info">
                    <h3>${name}</h3>
                    <span>NE ${level}</span>
                </div>
                <div class="char-actions">
                    <button class="action-btn delete-btn" title="Apagar" style="color:var(--danger)">✖</button>
                    <button class="action-btn load-btn" title="Carregar">➜</button>
                </div>
            `;

                // Delete Action
                item.querySelector('.delete-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteFromLibrary(identifier);
                });

                // Load Action
                item.querySelector('.load-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm("Carregar este herói? Alterações não salvas no herói atual serão perdidas.")) {
                        loadData(char);
                        // Highlight active
                        document.querySelectorAll('.char-item').forEach(i => i.classList.remove('active'));
                        item.classList.add('active');
                    }
                });

                list.appendChild(item);
            });
    }

    // Sidebar Event Listeners
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            console.log("Toggle Sidebar clicked");
            const sidebar = document.getElementById('appSidebar');
            sidebar.classList.toggle('collapsed');
            console.log("Collapsed state:", sidebar.classList.contains('collapsed'));
            sidebarToggle.textContent = sidebar.classList.contains('collapsed') ? '❯' : '❮';
        });
    }

    document.getElementById('sidebarSearch')?.addEventListener('input', renderSidebar);

    document.getElementById('btn-new-hero')?.addEventListener('click', () => {
        if (confirm("Criar novo herói? Alterações não salvas serão perdidas.")) {
            localStorage.removeItem(STORAGE_KEY);
            location.reload();
        }
    });

    document.getElementById('btn-save-lib')?.addEventListener('click', () => {
        // Force a save to update STORAGE_KEY and get full object
        saveData();
        const json = localStorage.getItem(STORAGE_KEY);
        if (!json) {
            alert("Erro: Não foi possível obter dados do herói para salvar.");
            return;
        }
        const currentData = JSON.parse(json);
        if (!currentData) {
            alert("Erro: Dados do herói inválidos.");
            return;
        }
        saveToLibrary(currentData);
    });

    // Import/Export
    document.getElementById('btn-export-json')?.addEventListener('click', () => {
        saveData();
        const currentData = localStorage.getItem(STORAGE_KEY);
        if (!currentData) return;
        const dataObj = JSON.parse(currentData);
        const name = (dataObj.meta?.heroName || "heroi").replace(/[^a-z0-9]/gi, '_').toLowerCase();

        const blob = new Blob([currentData], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${name}.json`;
        a.click();
        URL.revokeObjectURL(url);
    });

    document.getElementById('btn-import-json')?.addEventListener('click', () => {
        const fileInput = document.getElementById('importFile');
        if (fileInput) fileInput.click();
    });

    document.getElementById('importFile')?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                if (confirm(`Importar ${data.meta?.heroName || 'Herói'}? Isso substituirá o herói atual.`)) {
                    loadData(data);
                    // Also save to current workspace
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
                }
            } catch (err) {
                alert("Erro ao ler arquivo JSON");
                console.error(err);
            }
        };
        reader.readAsText(file);
    });

    // Initial Render
    renderSidebar();

});
