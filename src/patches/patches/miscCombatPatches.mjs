Player.prototype.unavoidableSummonAttack = function () {
    const event = new PlayerSummonAttackEvent();
    const targetImmune = this.target.isImmuneTo(this) || this.stats.summoningMaxHit === 0;
    if (this.manager.areaRequirementsMet
        &&
        !targetImmune) {
        const isBarrier = this.target.isBarrierActive;
        let damage = rollInteger(1, this.stats.summoningMaxHit);
        damage = this.modifySummonAttackDamage(damage, isBarrier);
        damage = this.clampSummonAttackDamage(damage, this.target);
        this.target.damage(damage, 'SummonAttack');
        const lifesteal = Math.floor((this.modifiers.summoningAttackLifesteal / 100) * damage);
        if (lifesteal > 0)
            this.heal(lifesteal);
        if (damage > 0)
            this.rewardForSummonDamage(damage, isBarrier);
        event.damage = damage;
    }
    else {
        this.target.fireMissSplash(targetImmune);
        event.missed = true;
    }
    event.interval = this.timers.summon.maxTicks * TICK_INTERVAL;
    this._events.emit('summonAttack', event);
    this.startSummonAttack();

}

const buffList = game.combatEffects.allObjects.filter(
    buff => buff.effectGroups.some(group => group === game.combatEffectGroups.getObjectByID("melvorD:Buff"))
        && checkEffectPurePos(buff)
);
/*
const unBbuffList = game.combatEffects.allObjects.filter(buff => buff.effectGroups.some(group => group == game.combatEffectGroups.getObjectByID("melvorD:Buff")));
const smallerSet = new Set(buffList);
const difference = unBbuffList.filter(effect => !smallerSet.has(effect));
console.table(difference.map(effect => ({
    ID: effect.id,
    Name: effect.name || effect.userProvidedName,
    Groups: effect.effectGroups?.map(g => g.id).join(', ')
})));*/
export function miscCombatPatches({ patch }) {
    patch(Player, 'getSlotAttacks').replace(function (_, slot) { // HYPER grimy patch just to get this fucking mod out the door
        if (slot.item.SpecWeaponStats && slot.slot._localID == "Gloves")
            return []
        return slot.item.specialAttacks;
    })

    patch(PlayerModifierTable, 'getAmmoPreservationChance').replace(function () {
        let chance = this.bypassAmmoPreservationChance;
        chance += this.ammoPreservationChance;
        let maxPreserve = 80 + game.modifiers.getValue("WTM:ammoPreservationCap", ModifierQuery.EMPTY)
        return clampValue(chance, 0, maxPreserve);
    })
    patch(PlayerModifierTable, 'getCritChance').after(function (ret, type) {
        let r2 = ret;
        let mod1 = this.getValue("WTM:critChance10000Acc", ModifierQuery.EMPTY);
        let mod2 = this.getValue("WTM:critChance25Stealth", ModifierQuery.EMPTY);
        if (mod1)
            r2 += mod1 * Math.floor(game.combat.player.stats._accuracy / 10000);
        if (mod2)
            r2 += mod2 * Math.floor(this.thievingStealth / 25)
        return r2
    });

    // by Rafag combat Bug-1
    // why the replace...
    // more replaces, more incompatibilities. 
    // Here I think you are trying to add the pierce resistences.
    // But I noticed that the reduction kinda aways being effective. 

    // original
    //patch(Character, "modifyAttackDamage").replace(function (_, target, attack, damage, applyReduction = true) {
    //    if (target.isBarrierActive || this.modifiers.disableAttackDamage > 0)
    //        return 0; //No damage if there is a barrier or modifier.
    //    // Apply Damage Modifiers
    //    damage = this.applyDamageModifiers(target, damage);
    //    if (attack.isDragonbreath)
    //        damage *= 1 + target.modifiers.dragonBreathDamage / 100;
    //    const redred = this.modifiers.getValue("WTM:critDRPierce", ModifierQuery.EMPTY) || 0 * attack.hasJustCrit;
    //    // Apply Target Damage Reduction
    //    damage *= 1 - Math.max(0, (target.stats.getResistance(this.damageType) - redred) / 100);
    //    return Math.floor(damage);
    //
    //});

    // option with replace
    patch(Character, "modifyAttackDamage").replace(function (_, target, attack, damage, applyReduction = true) {
        if (target.isBarrierActive || this.modifiers.disableAttackDamage > 0)
            return 0; //No damage if there is a barrier or modifier.
        // Apply Damage Modifiers
        damage = this.applyDamageModifiers(target, damage);
        if (attack.isDragonbreath)
            damage *= 1 + target.modifiers.dragonBreathDamage / 100;

        // by Rafag combat Bug-0
        // Here, you have to consider the applyReduction and reduce the damage. 
        // Remember, applyReduction == true means apply Resistance. 
        // applyReduction == false, means ignore resistance

        if (!applyReduction)
        {
            // ignore the resistance and just send the damage 
            return Math.floor(damage);
        }
        
        // by Rafag combat Bug-1
        // Here, there is a problem with the redred calculation. 
        // You are probably trying to avoid an undefined here with getValue || 0, but...
        // 0 * attack.hasJustCrit is calculated first. 
        // are you trying to avoid undefined on attack.hasJustCrit?

        //const redred = this.modifiers.getValue("WTM:critDRPierce", ModifierQuery.EMPTY) || 0 * attack.hasJustCrit;
        const redred = (this.modifiers.getValue("WTM:critDRPierce", ModifierQuery.EMPTY) || 0) * (attack.hasJustCrit || 0);

        // Apply Target Damage Reduction
        damage *= 1 - Math.max(0, (target.stats.getResistance(this.damageType) - redred) / 100);
        return Math.floor(damage);
        



    });

    // option with after
    // This keeps the game function untouched, so it is safer with other mods.
    // To use it, remove the replace above and uncomment this. I'm certain that you know that both can't be active or the bonus will be doubled.
    // The game already applied the full resistance here, so we undo it and apply the reduced one.
    // The game also rounds the damage before this, so the result can differ a little from the replace (up to 5 points, or 20 when the resistance is above 80%).
    // It covers both Bug-0 (ignore resistance) and Bug-1 (resistance pierce on critical hits).
    // Limitation: against 100% resistance the game damage is already 0, so there is nothing to undo.

    //patch(Character, "modifyAttackDamage").after(function (finalDamage, target, attack, damage, applyReduction = true) {
    //    const resistance = target.stats.getResistance(this.damageType);
    //    if (finalDamage <= 0 || resistance >= 100)
    //    {
    //        return; // No return value = keep the game damage
    //    }
    //    
    //    const fullDamage = finalDamage / (1 - resistance / 100); // Damage before the resistance
    //    
    //    // Bug-0: ignore the whole resistance
    //    if (!applyReduction)
    //    {
    //        return Math.floor(fullDamage);
    //    }
    //    
    //    // Bug-1: pierce part of the resistance, only on critical hits
    //    const pierce = this.modifiers.getValue("WTM:critDRPierce", ModifierQuery.EMPTY);
    //    
    //    if (!pierce || !attack.hasJustCrit || resistance <= 0)
    //    {
    //        return;
    //    }
    //    
    //    const reducedResistance = Math.max(0, resistance - pierce);
    //    return Math.floor(fullDamage * (1 - reducedResistance / 100));
    //});


    
    patch(Player, "attack").after(function (dam, target, attack) {
        if (rollPercentage(this.game.modifiers.getValue("WTM:blessingChance", ModifierQuery.EMPTY))) {
            for (let w = 0; w < 3; w++) {
                const ourEf = buffList[Math.floor(Math.random() * buffList.length)]
                changeEffectPotency(ourEf, 3);
                this.applyCombatEffect(ourEf, this, { type: "Attack", WTMSpecial: true }, undefined);
            }

        }
    });

    patch(Player, "attack").after(function (dam, target, attack) {

        // by Rafag combat Bug-3
        // Here, the mounted strike was behaiving strange... No damage and the summons did not attack.
        // who is attack.summonFollowAttacks? here was undefined...
        // I think you wanted to use the same attack hit that exist in the attack function, so I defined it there.
        // Also, the same brakets issue here. 0+getValue() is before summonFollowAttacks || 0. this also break the calculation. 
        
        //let count = attack.summonFollowAttacks || 0 + this.game.modifiers.getValue("WTM:ExtraSummonHits", ModifierQuery.EMPTY);

        let count = 0
        if (attack.id == "WTM:MountedStrike")
            count = 1 

        count += this.game.modifiers.getValue("WTM:ExtraSummonHits", ModifierQuery.EMPTY);
        if (count && attack.attackHit) {
            const player = this;
            setTimeout(() => {

                while (count > 0 && player.stats.canSummonAttack) {
                    player.unavoidableSummonAttack();
                    count--;
                }
            }, 150);
        }

        if (attack.id == "WTM:PandorasSpark") {
            const funnyNum1 = Math.floor(Math.random() * game.combatEffects.allObjects.length);
            const funnyNum2 = Math.floor(Math.random() * game.combatEffects.allObjects.length)
            const ourEffect = game.combatEffects.allObjects[funnyNum1];
            const theirEffect = game.combatEffects.allObjects[funnyNum2];
            const potenc = this.game.modifiers.getValue("WTM:ExtraPotencyEffects", ModifierQuery.EMPTY)
            changeEffectPotency(ourEffect, potenc);
            changeEffectPotency(theirEffect, potenc);
            this.applyCombatEffect(ourEffect, this, { type: "Attack", WTMSpecial: true }, undefined)
            target.applyCombatEffect(theirEffect, this, { type: "Attack", WTMSpecial: true }, undefined)
        }
    });
    patch(Character, "removeCombatEffect").before(function (effect) {
        const activeEffect = this.activeEffects.get(effect);

        if (activeEffect?.WTMmutated) { //Edwin crashed here so more defensive coding 
            changeEffectPotency(activeEffect, false)
            activeEffect.WTMmutated = undefined;
        }
    });
    patch(Player, "onMagicAttackFailure").after(function (o) {
        this.attackInterrupted = true;
    });
    patch(Monster, "corruptedMedia").get(function (originalFn) {
        const abysMan = this.namespace === 'melvorItA';
        if (!abysMan) {
            return this.media;
        }
        return originalFn();
    });
    patch(EffectRenderer, "addEffectIcon").after(function (_, activeEffect, turnText, tooltipContent, media) {
        if (activeEffect.source.WTMSpecial) {
            this.icons.get(activeEffect).number.classList.add("construction-victory");
        }
    });

}
const nmbrKeys = ['maxPercent', 'minPercent', 'maxValue', 'minValue'];

function changeEffectPotency(effect, potC) {
    if (effect.damageGroups) {
        Object.values(effect.damageGroups).forEach(group => {
            for (const dam of group.damage) {
                for (const a of nmbrKeys) {
                    if (dam[a] !== undefined) {
                        if (!potC && dam._origValues && dam._origValues[a] !== undefined) {
                            dam[a] = dam._origValues[a];
                        }
                        else if (potC) {
                            if (!dam._origValues) dam._origValues = {};
                            dam._origValues[a] = dam[a];
                            dam[a] = dam[a] * potC;
                        }
                    }
                }
                if (!potC)
                    delete dam._origValues;
            }
        })
    }
    if (effect.statGroups) {
        Object.values(effect.statGroups).forEach(group => {
            for (const mod of group?.modifiers || []) {
                if (mod.origV && !potC) { mod.value = mod.origV; mod.origV = null; }
                else {
                    mod.origV = mod.value;
                    mod.value = mod.value * potC
                }
            }
            for (const combt of group?.combatEffects || []) { if (combt.effect) changeEffectPotency(combt.effect, potC) }


        })
    }
    effect.WTMmutated = true;
}


function checkEffectPurePos(effect) {
    if (effect.target !== "Self") return true; //doesn't matter then
    if (effect.statGroups) {
        for (const group of Object.values(effect.statGroups)) {
            for (const mod of group?.modifiers || []) {
                if ((mod.value < 0) !== mod.modifier.inverted) { return false; }

            }
            for (const combt of group?.combatEffects || []) { if (combt.effect && !checkEffectPurePos(combt.effect)) return false; }


        }
    }
    return true;
}