'use strict';
// Each row follows the language selector order. Only UI strings belong here.
const StudioI18n = (() => {
  const languages=['en','kk','ru'];
  const messages={
    update: ["New version · Open in a new tab ↗","Жаңа нұсқаны жаңа қойындыда ашу ↗","Открыть новую версию в другой вкладке ↗"],
    imported: ["Plan loaded locally. Use Save JSON to keep your changes.","Жоспар ашылды. Өзгерістерді сақтау үшін «JSON сақтау» түймесін басыңыз.","План загружен локально. Для сохранения изменений нажми «Сохранить JSON»."],
    otherVersion: ["Unsupported file format or version. Your current plan is unchanged.","Файл пішіміне немесе нұсқасына қолдау жоқ. Ағымдағы жоспар өзгерген жоқ.","Формат или версия файла не поддерживается. Текущий план не изменён."],
    invalidFile: ["Choose a valid workshop plan in JSON format. Your current plan is unchanged.","Жоспардың дұрыс JSON файлын таңдаңыз. Ағымдағы жоспар өзгерген жоқ.","Выбери корректный JSON с планом мастерской. Текущий план не изменён."],
    loadFailed: ["Could not load the plan","Жоспар ашылмады","Не удалось загрузить план"],
    confirmLoad: ["Load plan","Жоспарды ашу","Загрузить план"],
    itemCount: ["Items: {count}","Нысандар саны: {count}","Предметов: {count}"],
    replaceNotice: ["The current plan and any unsaved changes will be replaced. The file stays on this device.","Ағымдағы жоспар мен сақталмаған өзгерістер жаңа жоспармен ауыстырылады. Файл осы құрылғыда қалады.","Новый план заменит текущий. Несохранённые изменения будут потеряны. Файл останется на этом устройстве."],
    replacePlan: ["Load this layout?","Осы жоспарды ашасыз ба?","Загрузить этот план?"],
    load: ["Load JSON ↑","JSON жүктеу ↑","Загрузить JSON ↑"],
    title: ["Workshop planner","Шеберхана жоспары","План мастерской"],
    save: ["Save JSON ↓","JSON сақтау ↓","Сохранить JSON ↓"],
    room: ["Room","Бөлме","Помещение"],
    view: ["View mode","Көрініс режимі","Вид модели"],
    plan: ["Top view","Үстінен көрініс","План сверху"],
    three: ["3D view","3D көрініс","3D-модель"],
    scene: ["Workshop floor plan with equipment","Жабдықтар көрсетілген шеберхана жоспары","План мастерской с оборудованием"],
    rotate: ["Rotate the selected item by 90°","Таңдалған нысанды 90°-қа бұру","Повернуть выбранный предмет на 90°"],
    lower: ["Lower partition","Қалқаны аласарту","Снизить перегородку"],
    raise: ["Show full partition","Қалқаны толық көрсету","Показать перегородку"],
    out: ["Zoom out","Кішірейту","Уменьшить"],
    in: ["Zoom in","Үлкейту","Увеличить"],
    home: ["Reset view","Бастапқы көрініс","Общий вид"],
    panel: ["Side panel","Бүйірлік тақта","Панель"],
    equipment: ["Equipment","Жабдықтар","Оборудование"],
    settings: ["Settings","Баптаулар","Настройки"],
    add: ["Add equipment","Жабдық қосу","Добавить оборудование"],
    dims: ["Length × depth × height, mm","Ұзындығы × тереңдігі × биіктігі, мм","Длина × глубина × высота, мм"],
    edit: ["Edit","Өзгерту","Изменить"],
    copy: ["Duplicate","Көшірме жасау","Создать копию"],
    delete: ["Delete","Жою","Удалить"],
    totalLength: ["Total length, mm","Жалпы ұзындығы, мм","Общая длина, мм"],
    width: ["Width, mm","Ені, мм","Ширина, мм"],
    roomHeight: ["Height, mm","Биіктігі, мм","Высота, мм"],
    receptionDepth: ["Reception depth, mm","Қабылдау аймағының тереңдігі, мм","Глубина ресепшна, мм"],
    workshop: ["Workshop","Цех","Цех"],
    openings: ["Openings, mm","Ойықтар, мм","Проёмы, мм"],
    offsetHelp: ["Measure from the left wall to the start of the opening, facing the workshop from the entrance.","Кіреберістен цехқа қарап тұрып, сол жақ қабырғадан ойықтың шетіне дейінгі қашықтықты өлшеңіз.","Отступ от левой стены до начала проёма, если смотреть от входа в сторону цеха."],
    front: ["Street entrance","Көшеден кіретін есік","Вход с улицы"],
    left: ["Left gap, mm","Сол жақ, мм","Слева, мм"],
    gate: ["Door from reception to workshop","Қабылдау аймағынан цехқа кіретін есік","Дверь из ресепшна в цех"],
    second: ["Second opening in partition","Қалқадағы екінші ойық","Второй вход в перегородке"],
    matchTip: ["Copy the width and left offset of the street entrance","Сыртқы есіктің енін және сол жақтан арақашықтығын көшіру","Скопировать ширину и отступ уличного входа"],
    match: ["Match entrance","Кіреберістей ету","Как у входа с улицы"],
    centerTip: ["Align the centers of both openings","Екі ойықтың ортасын бір сызыққа келтіру","Выровнять по центру уличного входа"],
    center: ["Center","Ортаға келтіру","По центру"],
    hideTip: ["Set the width to 0 mm to hide the second opening.","Екінші ойықты жасыру үшін енін 0 мм деп белгілеңіз.","Ширина 0 мм скрывает второй вход."],
    rear: ["Rear opening","Артқы ойық","Задний проём"],
    applySize: ["Apply dimensions","Өлшемдерді қолдану","Применить размеры"],
    retry: ["Retry save","Қайта сақтау","Повторить сохранение"],
    close: ["Close","Жабу","Закрыть"],
    templates: ["Equipment templates","Жабдық үлгілері","Шаблоны оборудования"],
    zone: ["Zone","Аймақ","Зона"],
    reception: ["Reception","Қабылдау","Ресепшн"],
    name: ["Name","Атауы","Название"],
    body: ["Overall dimensions, mm","Габариттік өлшемдері, мм","Габариты корпуса, мм"],
    length: ["Length","Ұзындығы","Длина"],
    depth: ["Depth","Тереңдігі","Глубина"],
    height: ["Height","Биіктігі","Высота"],
    cancel: ["Cancel","Бас тарту","Отмена"],
    place: ["Add to plan","Жоспарға қосу","Добавить на план"],
    applied: ["Dimensions updated.","Өлшемдер жаңартылды.","Размеры применены."],
    unit: ["mm","мм","мм"],
    overlap: ["Check equipment dimensions and placement. Items overlap or extend beyond their zone.","Жабдықтардың өлшемі мен орнын тексеріңіз. Кейбірі қабаттасқан немесе аймақ шегінен шығып кеткен.","Проверь размеры и положение оборудования. Есть пересечение или выход за границы зоны."],
    cutaway: ["3D · Cutaway","3D · Қима көрініс","3D · стены в разрезе"],
    planHint: ["Drag an item from the list or move it on the plan.","Нысанды тізімнен жоспарға сүйреп әкеліңіз немесе жоспарда жылжытыңыз.","Перетащи предмет из списка или передвинь его на плане."],
    orbitHint: ["Drag to orbit. Select an item to see its dimensions. Adding or editing equipment switches to Top view.","Көріністі бұру үшін сүйреңіз. Өлшемдерін көру үшін нысанды таңдаңыз. Жабдықты қосқанда немесе өзгерткенде жоспар үстінен көрсетіледі.","Перетаскивай для обзора. Выбери предмет, чтобы увидеть размеры. При добавлении и изменении оборудования включается вид сверху."],
    rotation: ["Rotation","Бұрылу бұрышы","Поворот"],
    listed: ["In equipment list","Жабдықтар тізімінде","В списке оборудования"],
    unplace: ["Remove from plan","Жоспардан алып тастау","Убрать с плана"],
    replace: ["Place on plan","Жоспарға қою","Поставить на план"],
    editItem: ["Edit equipment","Жабдықты өзгерту","Изменить оборудование"],
    apply: ["Apply","Қолдану","Применить"],
    suffix: ["copy","көшірме","копия"],
    enterName: ["Enter a name.","Атауын енгізіңіз.","Введи название."],
    noFit: ["The item does not fit in this zone. Check its dimensions or choose another zone.","Жабдық бұл аймаққа сыймайды. Өлшемдерін тексеріңіз немесе басқа аймақты таңдаңыз.","Предмет не помещается в выбранной зоне. Проверь габариты или выбери другую зону."],
    turnFirst: ["This item does not fit in its current orientation. Rotate it on the plan first.","Нысан бұл қалыпта сыймайды. Алдымен оны жоспарда бұрыңыз.","В текущем положении предмет не помещается. Сначала поверни его на плане."],
    full: ["No free space in this zone. Choose another zone or change the dimensions.","Бұл аймақта бос орын жоқ. Басқа аймақты таңдаңыз немесе өлшемдерді өзгертіңіз.","В этой зоне нет свободного места. Выбери другую зону или измени размеры."],
    confirm: ["Delete “{name}” from this project?","«{name}» нысанын жобадан жоясыз ба?","Удалить «{name}» из проекта?"],
    noSpace: ["No free space found.","Бос орын табылмады.","Не удалось найти свободное место."],
    noTurn: ["There is not enough room to rotate this item.","Нысанды бұруға орын жеткіліксіз.","Для поворота не хватает места между стенами."],
    saving: ["Saving layout…","Жоспар сақталып жатыр…","Сохраняю расстановку…"],
    conflict: ["The layout changed in another tab. Use “Save JSON” to keep your version, then reload to see the saved project.","Жоспар басқа қойындыда өзгерді. Өз нұсқаңызды «JSON сақтау» арқылы сақтап, жобаны көру үшін бетті жаңартыңыз.","План изменён в другой вкладке. Сохрани свою версию кнопкой «Сохранить JSON». Обнови страницу, чтобы открыть сохранённый проект."],
    local: ["Layout saved to Git on this computer.","Жоспар осы компьютердегі Git репозиторийіне сақталды.","Расстановка сохранена в Git на этом компьютере."],
    disk: ["Layout saved to disk. Git commit failed.","Жоспар файлға сақталды. Git коммитін жасау мүмкін болмады.","Расстановка записана в файл. Создать коммит пока не удалось."],
    pending: ["Saved locally. Waiting to sync with GitHub.","Осы компьютерде сақталды. GitHub-пен синхрондау күтілуде.","Коммит сохранён на компьютере. Отправка в GitHub ожидает подключения."],
    synced: ["Layout saved to GitHub.","Жоспар GitHub-та сақталды.","Расстановка сохранена в GitHub."],
    offline: ["Server unavailable. Save your changes as JSON.","Сервер қолжетімсіз. Өзгерістерді JSON түрінде сақтаңыз.","Сервер недоступен. Сохрани изменения в JSON."],
    standalone: ["Offline file · Save changes as JSON.","Дербес файл · Өзгерістерді JSON түрінде сақтауға болады.","Автономный файл · изменения можно сохранить в JSON."],
    loaded: ["Layout loaded from project.","Жоспар жобадан жүктелді.","Расстановка загружена из проекта."],
    portable: ["You can save changes as JSON.","Өзгерістерді JSON түрінде сақтауға болады.","Изменения можно сохранить в JSON."],
    fallback: ["Saved layout unavailable. Showing the default layout.","Сақталған жоспар қолжетімсіз. Бастапқы жоспар көрсетілді.","Сохранённая конфигурация недоступна. Показана исходная модель."],
    ready: ["JSON download started.","JSON файлын жүктеп алу басталды.","Началось скачивание JSON."],
    failed: ["Could not save the JSON file.","JSON файлын сақтау мүмкін болмады.","Не удалось сохранить JSON."],
    laser: ["CO₂ laser","CO₂ лазері","CO₂-лазер"],
    printer: ["Roll printer","Орамды принтер","Рулонный принтер"],
    laminator: ["Manual laminator","Қол ламинаторы","Ручной ламинатор"],
    table: ["Assembly table","Құрастыру үстелі","Монтажный стол"],
    uvPrinter: ["UV printer","УК-принтер","УФ-принтер"],
    plotter: ["Cutting plotter","Кескіш плоттер","Режущий плоттер"],
    rack: ["Shelving unit","Сөре","Стеллаж"],
    desk: ["Computer desk","Компьютер үстелі","Компьютерный стол"],
    chair: ["Office chair","Кеңсе креслосы","Компьютерное кресло"],
    custom: ["Custom item","Өзге нысан","Свой предмет"],
    language: ["Language","Тіл","Язык"],
    whole: ["Enter dimensions and offsets in whole millimeters.","Өлшемдер мен арақашықтықтарды бүтін миллиметрмен енгізіңіз.","Укажи размеры и отступы в целых миллиметрах."],
    roomRange: ["Check the room length, width and height.","Бөлменің ұзындығын, енін және биіктігін тексеріңіз.","Проверь длину, ширину и высоту помещения."],
    minShop: ["Leave at least 2000 mm for the workshop.","Цехтың ұзындығы кемінде 2000 мм болуы керек.","Оставь для цеха не менее 2000 мм длины."],
    doorHeight: ["{door} — height must be between 300 mm and ceiling height.","{door} — биіктігі кемінде 300 мм болуы және төбеден аспауы керек.","{door} — высота должна быть от 300 мм до высоты потолка."],
    doorWidth: ["{door} — minimum width is 300 mm.","{door} — ені кемінде 300 мм болуы керек.","{door} — укажи ширину от 300 мм."],
    doorOutside: ["{door} extends past the wall. The left gap and width combined must not exceed {width} mm.","{door} қабырға шегінен шығады. Сол жақтағы арақашықтық пен еннің қосындысы {width} мм-ден аспауы керек.","{door} выходит за стену. Сумма отступа и ширины должна быть не больше {width} мм."],
    doorOverlap: ["The partition openings overlap. Adjust the width or left gap.","Қалқадағы ойықтар қабаттасады. Енін немесе сол жақтан арақашықтығын өзгертіңіз.","Два проёма в перегородке пересекаются. Измени ширину или отступ."],
    itemRange: ["Enter whole millimeters. Length and depth must be 10–100000 mm and height 10–8000 mm.","Өлшемдерді бүтін миллиметрмен енгізіңіз. Ұзындығы мен тереңдігі 10–100000 мм, биіктігі 10–8000 мм болуы керек.","Введи целые миллиметры. Длина и глубина от 10 до 100000 мм, высота от 10 до 8000 мм."]
  };
  let language='en';
  function tr(key,vars={}){
    const pattern=messages[key][languages.indexOf(language)];
    return pattern.replace(/\{(\w+)\}/g,(_,name)=>String(vars[name]));
  }
  function switchTo(code){
    language=languages.includes(code)?code:'en';
    return language;
  }
  // Older layouts use the Russian template strings as their internal labels.
  // Match the entire generated name so user text that shares a prefix stays intact.
  function templateDepth(item,source='ru'){
    if(item.customLabel)return null;
    const index=languages.indexOf(source);
    if(index<0)return null;
    const base=messages[item.name][index],suffix=' · '+messages.suffix[index];
    if(!item.label.startsWith(base))return null;
    const tail=item.label.slice(base.length);
    const count=tail.length/suffix.length;
    if(Number.isInteger(count)&&tail===suffix.repeat(count))return count;
    const compact=tail.match(/^ · (.+) × ([1-9]\d*)$/);
    return compact&&compact[1]===messages.suffix[index]&&Number.isSafeInteger(+compact[2])
      ? +compact[2] : null;
  }
  function templateLabel(name,count,code=language){
    const index=languages.indexOf(code);
    const base=messages[name][index],suffix=' · '+messages.suffix[index];
    return base.length+count*suffix.length<=80
      ? base+suffix.repeat(count) : base+suffix+' × '+count;
  }
  function translateItem(item,source,target){
    const count=templateDepth(item,source);
    return count===null?{...item,customLabel:true}:{...item,label:templateLabel(item.name,count,target)};
  }
  function exportProject(project){
    return {...project,language,equipment:project.equipment.map(item=>translateItem(item,'ru',language))};
  }
  return {tr,switchTo,translateItem,templateDepth,templateLabel,exportProject};
})();
if(typeof module!=='undefined')module.exports=StudioI18n;
