const { loadModule, loadTemplates, loadStylesheet } = mod.getContext(import.meta);

const { patchTranslations } = await loadModule('src/language/translationManager.mjs');

const { patchSkillsBeforeDataReg, patchSkillsAfterDataReg } = await loadModule('src/patches/skillPatchesCaller.mjs');
const { patchMods } = await loadModule('src/patches/modPatches/modPatchesCaller.mjs');
const { getRielkLangString } = await loadModule('src/language/translationManager.mjs');


const { SettingsManager } = await loadModule('src/patches/patches/weaponMastery/weaponMasterySettings.mjs');
const { addWeaponType } = await loadModule('src/patches/patches/weaponMastery/addWeaponType.mjs');
const { firstTimePopup } = await loadModule('src/patches/patches/weaponMastery/firstTimePopup.mjs');



export async function setup(ctx) {
    setup = new Setup(ctx);
    await setup.loadInterfaceElements();

    await setup.applyPatches();
    await setup.loadData();
    await setup.applyOtherPatches();
    await setup.modCompatibility(ctx);
    await setup.lastChanges(ctx);
    let typeMap = new Set();
    ctx.onModsLoaded(async (ctx) => {
        typeMap = await setup.initSettings(ctx);
    })
    ctx.onCharacterLoaded(async (ctx) => {
        addWeaponType(ctx.settings.section('──⚔──'), typeMap);
        game.combat.player.equippedWeapon = game.combat.player.equipment.getItemInSlot("melvorD:Weapon"); // I don't think it's pretty either
        game.combat.player.equippedWeaponType = game.combat.player.equippedWeapon.weaponType ?? 0;
        let stup = false;
        try {
            stup = ctx.settings.section('──⚔──').get('stupid-mode');
        }
        catch (e) { }

        // by Rafag BUG-2
        // Here is where the problem with the 5% XP threshold is happening.
        // I noticed that it was 5% for my main save, but was right to my test save. 
        // the problem only started when I gave my test save the tools passive that I had (5%). then I noticed the problem. 
        // the masteries are active onLoad() via makemasteredweapon()
        // the extra 5% XP was computed on computeAllStats()
        // this took some skills over the threshold, but this did not update immediatly. 
        // You could force an update, but on reload, the problem came back, and you had to force the mastery to activate again.
        
        // I thought that only recheck the mastery table after the calculation would work, but you could trigger the extra 10% bonus XP 
        // after the calculation (imagine the 5% boost puting you last tool on mastery status and activating Tools tier 5)
        // this create the same problem, but now for 15%... Meaning that you have to recalculate...
        // to solve this, a solution is remove the weapon bonus XP, or making that tools do not work on permanent effects. 

        // Alternativly, we can do this: 

        //for (const m of game.weaponMasteries.allObjects)
        //    m.onLoad(stup)

        let bonusChanged;
        // at start, we have the base XP calculated
        do {

            bonusChanged = false;
            let bonus
            let newBonus

            // First, we check the current modifier
            bonus = game.modifiers.getValue("WTM:increaseWeaponXP", ModifierQuery.EMPTY) 

            // Then, we recalculate all de XP
            for (const m of game.weaponMasteries.allObjects) {
                m.activeWeapon = undefined
                m.onLoad(stup)
            }

            // We activathe the passives
            game.combat.computeAllStats();

            // And check again
            newBonus = game.modifiers.getValue("WTM:increaseWeaponXP", ModifierQuery.EMPTY)

            // If the bonus changed, we need to recalculate. 
            if (bonus != newBonus)
                    bonusChanged = true
        } while (bonusChanged);




        if (combatMenus.weaponMastery) {
            combatMenus.weaponMastery.initSubMenus();
            if (game.combat.player.equippedWeaponType) {
                combatMenus.weaponMastery.setWeapon(game.combat.player.equippedWeapon);
                combatMenus.weaponMastery.highlightButton(game.combat.player.equippedWeaponType);
                game.combat.computeAllStats();
            }
        }

    })
    ctx.onInterfaceReady(async (ctx) => {
        const popupS = ctx.characterStorage.getItem('popupSeen');
        if (!popupS && game.tutorial.complete) // REMOVE THIS WHEN PUBLISHING DO NOT FORGET
            firstTimePopup(ctx);                     // I rembered
        ctx.characterStorage.setItem('popupSeen', true);
    })
}


class Setup {
    constructor(ctx) {
        this.ctx = ctx;
        this.modList = [];
    }

    async loadInterfaceElements() {
        await loadStylesheet('src/interface/WTM-styles.css');
        await loadModule('src/interface/elements/WTMLangStringElement.mjs');

        await loadTemplates('src/interface/templates/WTM.html');
        await loadModule('src/interface/elements/WeaponMastery.mjs');

    }

    async applyPatches() {
        game._events.on('offlineLoopEntered', () => game.weaponMasteries.notifs = false);
        game._events.on('offlineLoopExited', () => game.weaponMasteries.notifs = true);

        patchTranslations(this.ctx);
        patchSkillsBeforeDataReg(this.ctx);
    }
    async applyOtherPatches() {
        patchSkillsAfterDataReg(this.ctx);
    }
    async loadData() {
        await this.ctx.gameData.addPackage('src/data/data_preentry.json');
        await this.ctx.gameData.addPackage('src/data/data.json');
        if (cloudManager.hasAoDEntitlementAndIsEnabled) { await this.ctx.gameData.addPackage('src/data/data_AoD.json') }
    }
    async modCompatibility(ctx) {
        this.ctx.onModsLoaded(() => {
            this.modList = mod.manager.getLoadedModList();
            patchMods(ctx, this.modList);
        });

    }
    async initSettings(ctx) {
        return SettingsManager.init(ctx);
    }
    async lastChanges(ctx) {

    }
}
