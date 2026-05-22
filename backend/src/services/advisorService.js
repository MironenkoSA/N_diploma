const pool = require('../config/db');

class AdvisorService {
  async recommend({ budget, areaHa, tasks }) {
    const taskList = Array.isArray(tasks) ? tasks.filter(Boolean) : (tasks ? [tasks] : []);

    // Fix #9: if no tasks provided, return empty result gracefully
    if (taskList.length === 0) {
      return { rules: [], listings: [], message: 'Выберите хотя бы одну задачу' };
    }

    const placeholders = taskList.map((_, i) => `$${i + 1}`).join(',');
    const rules = await pool.query(
      `SELECT * FROM advisor_rules
       WHERE task_type = ANY(ARRAY[${placeholders}]::varchar[])
       AND ($${taskList.length + 1}::numeric IS NULL OR max_budget IS NULL OR $${taskList.length + 1} >= min_budget)
       AND ($${taskList.length + 2}::numeric IS NULL OR max_area_ha IS NULL OR $${taskList.length + 2} <= max_area_ha)
       ORDER BY priority ASC`,
      [...taskList, budget || null, areaHa || null]
    );

    if (rules.rows.length === 0) {
      return { rules: [], listings: [], message: 'По вашим параметрам не найдено подходящей техники' };
    }

    const allCategories = [...new Set(rules.rows.flatMap(r => r.recommended_categories))];
    const allBrands     = [...new Set(rules.rows.flatMap(r => r.recommended_brands))];

    let listingQuery = `
      SELECT DISTINCT
        l.id, l.title, l.price, l.location,
        c.slug as category_slug, c.name as category_name,
        ls.brand, ls.model, ls.year, ls.power_hp, ls.engine_hours,
        (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image,
        cc.overall_score
      FROM listings l
      JOIN categories c ON c.id = l.category_id
      JOIN listing_specs ls ON ls.listing_id = l.id
      LEFT JOIN condition_checklist cc ON cc.listing_id = l.id
      WHERE l.status = 'active'
        AND c.slug = ANY($1::varchar[])
    `;
    const params = [allCategories];

    if (budget) {
      params.push(budget);
      listingQuery += ` AND l.price <= $${params.length}`;
    }

    listingQuery += ` ORDER BY
      CASE WHEN ls.brand = ANY($${params.length + 1}::varchar[]) THEN 0 ELSE 1 END,
      cc.overall_score DESC NULLS LAST, l.created_at DESC
      LIMIT 20`;
    params.push(allBrands);

    const listings = await pool.query(listingQuery, params);

    return {
      rules: rules.rows.map(r => ({
        taskType: r.task_type,
        description: r.description,
        recommendedCategories: r.recommended_categories,
        recommendedBrands: r.recommended_brands,
        powerRange: r.min_power_hp && r.max_power_hp
          ? `${r.min_power_hp}–${r.max_power_hp} л.с.`
          : null
      })),
      listings: listings.rows,
      meta: { budget: budget || null, areaHa: areaHa || null, tasks: taskList }
    };
  }

  getTaskTypes() {
    return [
      { value: 'garden',     label: 'Сад / огород' },
      { value: 'farming',    label: 'Полевые работы / вспашка' },
      { value: 'excavation', label: 'Земляные работы' },
      { value: 'transport',  label: 'Перевозка грузов' },
    ];
  }
}

module.exports = new AdvisorService();
