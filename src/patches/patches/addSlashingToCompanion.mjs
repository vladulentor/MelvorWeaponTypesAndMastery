export function addSlashingToCompanion({patch}){
 patch(Player,"applySummonDamageModifiers").after(function(damn, dam, isBarier){
    // by Rafag combat Bug-2
    // The slash bonus damage was not being added to the summon damage. 
    // luckly the consider the original return instead of the modded one. 

    // damn += this.modifiers.getValue("WTM:slashingOnSummon", ModifierQuery.EMPTY) * (this.equipmentStats.slashAttackBonus+this.modifiers.flatSlashAttackBonus) / 100
    return damn += this.modifiers.getValue("WTM:slashingOnSummon", ModifierQuery.EMPTY) * (this.equipmentStats.slashAttackBonus+this.modifiers.flatSlashAttackBonus) / 100
  }
);
}