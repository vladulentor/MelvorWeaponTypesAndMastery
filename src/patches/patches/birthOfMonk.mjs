export function birthOfMonk({ patch }) {
    patch(Player, "trackWeaponStat").replace(function (_, stat, amount = 1) {
        const weapon = this.equipment.getItemInSlot("melvorD:Weapon" /* EquipmentSlotIDs.Weapon */);
        const quiver = this.equipment.getItemInSlot("melvorD:Quiver" /* EquipmentSlotIDs.Quiver */);
        this.addItemStat(weapon, stat, amount);

        if (this.attackType === 'ranged' && quiver !== this.game.emptyEquipmentItem && quiver !== weapon) {
            this.addItemStat(quiver, stat, amount);
        }


    })
    patch(Player, 'getAccuracyValues').replace(function (orig) {
        const item = this.equipment.getItemInSlot("melvorD:Weapon" /* EquipmentSlotIDs.Weapon */);
        if (item instanceof EquipmentItem) {
            this.attackType = item.attackType;
        }

        // by Rafag Bug-Extra
        // just a anoyance... When I was opening the game with Combat Simulator [Myth], the CS was crashing. 
        // I found out that the empty hand was working, but gloves crash.
        // when I looked here, you put the type to empty hand, and not to gloves. 
        // It is almost never relevant, but the combat simulator creates a copy of your char to simulate, and this breaks it.
        // this does not make the CS work with gloves, but at least it load to be used with other weapons

        if (!this.attackType && item.fitsInSlot("melvorD:Gloves"))
            this.attackType = "melee";
     
        if (!this.attackType && item.id == "melvorD:Empty_Equipment")
            this.attackType = "melee";

        return orig();

    })
    patch(Player, 'computeAttackType').replace(function (_) {
        const item = this.equipment.getItemInSlot("melvorD:Weapon" /* EquipmentSlotIDs.Weapon */);
        if (item instanceof WeaponItem || item instanceof EquipmentItem) {
            this.attackType = item.attackType;

        // by Rafag Bug-Extra
        // Here, the same... as above
        if (!this.attackType && item.fitsInSlot("melvorD:Gloves"))
            this.attackType = "melee";
     
        if (!this.attackType && item.id == "melvorD:Empty_Equipment")
            this.attackType = "melee";

        }
        else {
            throw new Error(`Equipped weapon ${item.name} is not a weapon or equipment!`);
        }
        this.renderQueue.combatTriangle = true;

    })
    patch(Player, 'getEquipmentDamageType').replace(function (_) {
        const item = this.equipment.getItemInSlot("melvorD:Weapon" /* EquipmentSlotIDs.Weapon */);
        if (item instanceof WeaponItem) {
            return item.damageType;
        }
        else if (item instanceof EquipmentItem) {
            return this.game.normalDamage;

        }
        else {
            throw new Error(`Equipped weapon ${item.name} is not a weapon or equipment!`);
        }
    })
}
