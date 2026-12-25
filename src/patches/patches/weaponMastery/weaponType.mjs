// Hello, and welcome to hell
const ctx = mod.getContext(import.meta);

const { getRielkLangString, templateRielkLangString, addRielkLangStrings } = await ctx.loadModule('src/language/translationManager.mjs');
const { EffectRegistry } = await ctx.loadModule('src/patches/patchRegistry.mjs');


const noXP = { name: getRielkLangString("WTM_UNIQ_No_XP"), color: "#af0000", width: '0%' };
const stock = { name: getRielkLangString("WTM_UNIQ_Stock"), color: "#2dd432", width: '40%' };
const unusual = { name: getRielkLangString("WTM_UNIQ_Unusual"), color: "#3a9adf", width: '60%' };
const distinct = { name: getRielkLangString("WTM_UNIQ_Distinct"), color: "#d33290", width: '80%' };
const exotic = { name: getRielkLangString("WTM_UNIQ_Exotic"), color: "#ffaf02", width: '90%' };
const exoticpl = { name: getRielkLangString("WTM_UNIQ_Exotic+"), color: "#ffaf02", width: '100%' };

export const uniqtoclass = [noXP, stock, unusual, distinct, exotic, exoticpl, exoticpl, exoticpl, exoticpl];


class WeaponMasteryLevel extends RealmedObject {
    constructor(namespace, data, game, parentType, levelIndex) {
        super(namespace, data, game);
        this.changeFunc = [];
        if (data.changeFunc) {
            this.changeFunc = Array.isArray(data.changeFunc)
                ? data.changeFunc
                : [data.changeFunc];
        }
        this.type = parentType
        this.tooltips = [];
        if (data.tooltip) for (const [ind, key] of Object.entries(data.tooltip))
            this.tooltips[ind] = getRielkLangString(key)
        if (data.overwriteTypeIcons) this.overwriteTypeIcons = data.overwriteTypeIcons;
        // I absolutely hate doing it like this
        this.name = this.type._normName + " " + getLangString("MENU_TEXT_LEVEL_HEADER") + " " + levelIndex;
        if (data.specAttack) {
            this.changeFunc.push("addSpecialAttack");
            this.specAttack = game.specialAttacks.getObjectByID(data.specAttack);
        }
       
        if (data.shiny) this.shiny = data.shiny;
        if (data.order) this.order = data.order;
        this.wepModifiers = new StatObject(data, game, this._localID);
        if (data.uiMods) this.uiMods = new StatObject(data.uiMods, game, this._localID);
        else this.uiMods = this.wepModifiers; //hopefully js makes a shallow copy
        if (this.changeFunc)
            this.canCallChangeFunc = true;


    }


    callChangeFunc() {
        this.changeFunc.forEach(funcName => {
            const effectFunc = EffectRegistry[funcName];
            if (typeof effectFunc === "function") {
                effectFunc.call(this);
            } else {
                console.warn(`Effect not found in registry, going insane: ${funcName}`);
            }
        });
        this.canCallChangeFunc = false;
    }
}

const xpthresholds = [0, 7, 20, 40, 65, 95];
const MeleeMaterial = ["Bronze", "Iron", "Steel", "Mithril", "Crystal", "Adamant", "Rune", "Unholy", "Dragon", "Pure_Crystal", "Corundum", "Augite", "Divine", "Meteorite", "Abyssium", "Brumite", "Gloomite", "Witherite", "Netherite"];
const RangedMaterial = ["Normal", "Oak", "Willow", "Crystal", "Maple", "Yew", "Unholy", "Magic", "Redwood", "Pure_Crystal", "Elderwood", "Revenant", "Carrion", "Twisted", "Plagueroot", "Shadebark", "Crumbletain", "Whisperwillow"];
const MagicMaterial = ["Air", "Water", "Earth", "Fire", "Crystal", "Unholy", "Mystic", "Pure_Crystal", "Poison", "Infernal", "Despair", "Lightning", "Archaic", "Meteorite", "Calamity", "Abyssal", "Brume", "Gloom", "Wither", "Nether", "Desolation", "Cataclysm"];

export class WeaponMastery extends RealmedObject {
    constructor(namespace, data, game) {
       
        let stupid = false;
        super(namespace, data, game);
        this._normName = getRielkLangString(`WTM_WEAPON_NAME_${this._localID}`);
        if(data.stupidName){
            this._stupidName = data.stupidName
        }
        this._flavorText = getRielkLangString(`WTM_WEAPON_FLAVORTEXT_${this._localID}`);
        if(data.stupidFlavorText)
        {this._stupidFlavorText = data.stupidFlavorText}

        this._media = data.media;
        this._mediaAlt = data.mediaAlt;
        this._mediaCol = data.mediaCol;
        this.providedStats = new StatProvider();
        game.combat.registerStatProvider(this.providedStats);
        this._curLvl = 0;
        if (data.mat)
            this.mat = data.mat;
        if (data.uniq)
            this.uniq = data.uniq;
        if (data.kind)
            switch (data.kind) {
                case 'melee':
                    this.kind = MeleeMaterial;
                    break;
                case 'ranged':
                    this.kind = RangedMaterial;
                    break;
                case 'magic':
                    this.kind = MagicMaterial;
                    break;
                default:
                    this.kind = data.kind;
                    break;
            }
        this.Wtype = data.type;
        this.activeWeapon = undefined
        this.game = game;
        if (data.extraLangStrings) {
            if (data.extraLangStrings[setLang]) { addRielkLangStrings(data.extraLangStrings[setLang]) }
        }
        this.isPerWepMod = data.isPerWepMod ?? false;
        if (this.isPerWepMod) {
            this.wepProvidedStats = new StatProvider();
            game.combat.registerStatProvider(this.wepProvidedStats);
            this._providingMastWepStats = 0;
        } // This is very stupid and inefficient but FUCK IT
        this.wepModifiers = new StatObject(data.wepModifiers, game, this._localID);
        this._uiWepMod = this.wepModifiers;
        if (data.wepModShiny) this.wepModShiny = data.wepModShiny;

        // for (let i = 0; i < this.fixture.length; i++)
        //   this.fixture[i] = game.construction.fixtures.getObjectByID(this.fixture[i]);
        this.allWeapons = [];
        this.masteredWeapons = new Map();
        this.levels = data.levels.map(
            (lvl, i) => new WeaponMasteryLevel(namespace, lvl, game, this, i + 1)
        );

    }
    applyDataModification(data, game) {
        if (data.kind) // Note this first one may blow us up the bomb
            this.kind.push(data.kind);
        if (data.mat)
            this.mat.push(...data.mat);
        if (data.uniq)
            this.uniq.push(...data.uniq);
        if (data.killMe)
            this.shouldDie = 1;
    }
    get media() {
        return this.getMediaURL(this._media);
    }
    get mediaAlt() {
        return this.getMediaURL(this._mediaAlt);
    }
    get mediaCol() {
        return this.getMediaURL(this._mediaCol);
    }

    ToggleActiveWeapon(weap) {
        if (weap.weaponType?.name === this.name) {
            this.setActiveWeapon(weap);
        }
        else {
            this.unsetActiveWeapon();
        }
    }
    setActiveWeapon(weapon) {
        this.activeWeapon = true;
        this._cachedXP = this.allWeapons.reduce((acc, w) => {
            if (w.id === weapon.id) return acc;
            return acc + (w.weaponXPCapped || 0); // this java stuff with the return is so cool, I'd thought it just returns 1 since C++ 
        }, 0);
    }
    unsetActiveWeapon() {
        this.activeWeapon = false;

        this._cachedXP = this.allWeapons.reduce((acc, w) => {
            return acc + (w.weaponXPCapped || 0);
        }, 0);
    }
    get xp() {
        const weap = game.combat.player.equipment.getItemInSlot("melvorD:Weapon");
        if (this.activeWeapon === undefined) { this.ToggleActiveWeapon(weap) }
        return this.activeWeapon ? this._cachedXP + (weap?.weaponXPCapped || 0) : this._cachedXP;
    }
    get uncappedxpPercent() {
        return Math.min(100, this.xp / this.maxXP * 100);
    }
    get xpPercent() {
        return Math.min(this.uncappedxpPercent, this.xpPercentCap);
    }
    get xpPercentCap() {
        if (this.levelCap == 5) return 100;
        return xpthresholds[this.levelCap];
    }
    get active() {
        return this.levelCap > 0
    }
    xpAtLevel(i) {
        return Math.floor(this.maxXP * (xpthresholds[i] / 100))
    }
    get level() {
        const cap = this.levelCap;
        for (let i = cap; i >= 0; i--) {
            if (this.xp >= this.maxXP * (xpthresholds[i] / 100)) return i;
        }
        return 0;
    }
    get levelCap() {
        return this.fixture ? this.fixture.currentTier : 5;
    }
    get maxed() {
        return this._curLvl >= this.levelCap;
    }
    get IndMods() {
        return this.levelCap >= 2;
    }
    get doubledIndBonuses() {
        return 1 // this.levelCap >=5 ? 2 : 1;
    }
    makeWeaponConditional(weapon) { // deprecated
        const cond = new StatObject(this.wepModifiers, this.game, null);
        weapon.uniqMasteryMod = cond;
    }
    get progressToNextLevel() {
        const lv = this.level;
        const nlv = lv + 1;
        if (xpthresholds.length <= nlv) return 100;
        const thrxp = this.xp / this.maxXP * 100;
        return Math.min(100, 100 * (thrxp - xpthresholds[lv]) / (xpthresholds[nlv] - xpthresholds[lv]))
    }
    makeMasteredWeaponsMap() {
        for (const weapon of this.allWeapons) {
            if (weapon.masteryMaxed || weapon.isMaxMastery) {
                this.addweaponmastery(weapon, 1);
            }
        }
    }
    addweaponmastery(weapon, init = 0) {
        if (this.IndMods && !this.isPerWepMod) {
            this.providedStats.addStatObject(this.holdingWeaponTooltip(weapon), this.wepModifiers, this.doubledIndBonuses, 1);
        }
        if (!init && this.isPerWepMod) // while not in init, this will only be called with the current weapon, so it's safe
            this.toggleMasteredWeaponStats(true, weapon);
        weapon.masteryMaxed = 1;
        this.masteredWeapons.set(weapon.id, weapon);
        if (!init)
            this.game.combat.computeAllStats();
    }
    levelUp() {
        this._curLvl += 1;
        this.computeProvidedStats(false);
    }
    onLoad(stupid) {
        this.maxXP = this.allWeapons.reduce((tot, w) => tot + w.weaponXPCap, 0);
        // by Rafag
        
        // sequencing issue. 
        // this.level needs this.xp needs this.name
        // this.name needs to come before this.level
        // could cause issue on XP calc 
       
        this.name = stupid && this._stupidName ? this._stupidName : this._normName;
        this._curLvl = this.level;
        this.computeProvidedStats(false);
        if (combatSkillProgressTable.weaponTypesTable) {
            combatSkillProgressTable.weaponTypesTable.updateXP(this.game, this);
            combatSkillProgressTable.weaponTypesTable.updateLevel(this.game, this);

        }
        this.flavorText = stupid && this._stupidFlavorText ? this._stupidFlavorText : this._flavorText;
    }
    computeProvidedStats(updatePlayer = true) {
        this.providedStats.reset();
        for (let lvl = 1; lvl <= this._curLvl; lvl++) {
            this.providedStats.addStatObject(this.levels[lvl - 1], this.levels[lvl - 1].wepModifiers, 1, 1);
            if (this.levels[lvl - 1].canCallChangeFunc)
                this.levels[lvl - 1].callChangeFunc();
        }
        this.masteredWeapons.clear();
        this.makeMasteredWeaponsMap();
        if (updatePlayer)
            this.game.combat.computeAllStats();
    }
    toggleMasteredWeaponStats(t, weapon) { // This is probably extremely stupid and inefficient, but I don't really care, it works.
        if (t) {
            if (this._providingMastWepStats) return;
            this.wepProvidedStats.addStatObject(this.holdingWeaponTooltip(weapon), this.wepModifiers, this.doubledIndBonuses, 1);
            this._providingMastWepStats = 1;
        }
        else {
            if (!this._providingMastWepStats) return;
            this.wepProvidedStats.reset();
            this._providingMastWepStats = 0;

        }
    }
    checkXP() {
        const temlvl = this.level;
        while (temlvl > this._curLvl) {
            this.levelUp();
        }
    }
    holdingWeaponTooltip(weapon){ 
    return {name:templateRielkLangString('MENU_TOOLTIP_HOLDING_MASTERED', { wepName: weapon.name })};
    }
    // Debug functions
    showWeaponswithXP() {
        for (const weapon of this.allWeapons)
            if (weapon._weaponXP > 0)
                console.log("Weapon:", weapon.name, " XP:", weapon._weaponXP, "\n");
    }
    maxMeOut() {
        this._curLvl = 5;
        this.computeProvidedStats(true);
    }
    goUpToLv(lv) {
        this._curLvl = lv;
        this.computeProvidedStats(true);
    }
    permanentMaxMeOut() {
        this.allWeapons.forEach(weapon => {
            game.stats.Items.add(weapon, ItemStats.TotalAttacks, 100000);
        });
        this._curLvl = 5;
        this.computeProvidedStats(true);

    }
}

