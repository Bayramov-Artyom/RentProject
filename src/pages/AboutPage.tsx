import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarDays, MessageSquare, ShieldCheck, Sparkles, Users } from 'lucide-react';

const pillars = [
  {
    icon: CalendarDays,
    title: 'Бронь без хаоса',
    text: 'Каталог, занятость и заявка в одном потоке — от идеи встречи до подтверждённого слота.',
  },
  {
    icon: Building2,
    title: 'Площади под контролем',
    text: 'Организация ведёт объекты, цены, видимость и статусы заявок в едином кабинете.',
  },
  {
    icon: MessageSquare,
    title: 'Диалог по делу',
    text: 'Переписка привязана к конкретной брони: контекст не теряется в мессенджерах.',
  },
  {
    icon: Users,
    title: 'Корпоративный контур',
    text: 'Сотрудники бронируют внутренние пространства на условиях компании — быстро и прозрачно.',
  },
  {
    icon: ShieldCheck,
    title: 'Доверие к площадке',
    text: 'Модерация публикаций, роли и понятный жизненный цикл сделки снижают операционные риски.',
  },
  {
    icon: Sparkles,
    title: 'Гибкость форматов',
    text: 'Час, день, неделя или месяц — пространство под задачу, а не «аренда навсегда».',
  },
];

export default function AboutPage() {
  return (
    <div>
      <section className="relative overflow-hidden bg-[var(--hero-bg)]">
        <div className="absolute inset-0 noise-bg" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 md:pt-28 pb-16 md:pb-20">
          <p className="text-sm font-medium tracking-[0.18em] uppercase text-[var(--accent-solid)] mb-5">
            RentSlot
          </p>
          <h1 className="text-4xl md:text-5xl font-bold text-[var(--banner-fg)] leading-[1.12] mb-6">
            Пространство для бизнеса —
            <br />
            когда оно действительно нужно
          </h1>
          <p className="text-lg md:text-xl text-[var(--banner-fg)]/75 max-w-2xl leading-relaxed">
            Мы собрали аренду деловых помещений в один сервис: найти, забронировать и управлять площадями
            так же уверенно, как вы ведёте календарь встреч.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <div className="accent-line mb-4" />
        <h2 className="text-2xl md:text-3xl font-bold text-[var(--page-fg)] mb-5">Рынок меняется быстрее офисов</h2>
        <div className="space-y-5 text-[var(--text-muted)] text-base md:text-lg leading-relaxed">
          <p>
            Командам сегодня редко нужна «стена на три года». Нужна переговорная к завтрашнему питчу,
            зал на презентацию продукта, тихий кабинет на неделю выезда, временный офис под запуск проекта.
            А у владельцев площадей простаивают часы и дни, которые можно было бы заполнить — если бы спрос
            находил предложение без бесконечных звонков и таблиц.
          </p>
          <p>
            RentSlot закрывает этот разрыв. Мы превращаем свободные квадратные метры в доступный слот,
            а срочную потребность бизнеса — в понятную заявку с прозрачным статусом.
          </p>
        </div>
      </section>

      <section className="border-y border-[var(--border-soft)] bg-[var(--surface)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
          <div className="accent-line mb-4" />
          <h2 className="text-2xl md:text-3xl font-bold text-[var(--page-fg)] mb-5">Для кого мы строим платформу</h2>
          <div className="space-y-8 text-[var(--text-muted)] text-base md:text-lg leading-relaxed">
            <div>
              <h3 className="text-lg font-semibold text-[var(--page-fg)] mb-2">Компании и команды</h3>
              <p>
                Вы выбираете формат под задачу, видите занятость и оставляете заявку за минуты.
                Встреча с клиентом, собеседование, воркшоп, временный офис — пространство появляется тогда,
                когда оно усиливает результат, а не когда «наконец ответил менеджер».
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[var(--page-fg)] mb-2">Организации с фондом помещений</h3>
              <p>
                Бизнес-центры, сети коворкингов, корпоративные кампусы и владельцы площадей выводят объекты
                в каталог, принимают поток заявок, подтверждают брони, ведут оплату и диалог с клиентом
                в одном контуре. Сотрудники организации получают доступ к внутренним пространствам
                на ваших условиях — без отдельной бюрократии.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[var(--page-fg)] mb-2">Партнёры и инвесторы</h3>
              <p>
                За каждой бронью стоит повторяемая операционная модель: цифровой спрос на гибкую аренду,
                понятные роли, модерация качества и инфраструктура, которая масштабируется вместе с рынком
                гибридной работы. RentSlot — ставка на то, как бизнес будет пользоваться пространством завтра.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <div className="max-w-3xl mb-12">
          <div className="accent-line mb-4" />
          <h2 className="text-2xl md:text-3xl font-bold text-[var(--page-fg)] mb-3">Почему это работает</h2>
          <p className="text-[var(--text-muted)] text-base md:text-lg leading-relaxed">
            Не объявления «на всякий случай», а рабочий контур сделки: от витрины до завершения брони.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10">
          {pillars.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <div className="w-10 h-10 rounded-lg bg-[var(--hero-bg)] flex items-center justify-center mb-4">
                <Icon className="w-5 h-5 text-[var(--accent-solid)]" />
              </div>
              <h3 className="font-semibold text-[var(--page-fg)] mb-2">{title}</h3>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[var(--hero-bg)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
          <h2 className="text-2xl md:text-3xl font-bold text-[var(--banner-fg)] mb-5">
            Инфраструктура деловой аренды
          </h2>
          <p className="text-[var(--banner-fg)]/75 text-base md:text-lg leading-relaxed mb-6">
            Каталог с фильтрами под задачу. Календарь доступности. Жизненный цикл заявки — от подтверждения
            до оплаты и завершения. Чат внутри брони. Роли в организации. Отзывы после опыта.
            Модерация и доверие на уровне площадки. Всё это — чтобы пространство продавалось и использовалось
            предсказуемо, а не «как получится».
          </p>
          <p className="text-[var(--banner-fg)]/75 text-base md:text-lg leading-relaxed">
            RentSlot создан для тех, кто считает время и квадратные метры одинаково ценными активами.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 text-center">
        <h2 className="text-2xl md:text-3xl font-bold text-[var(--page-fg)] mb-4">
          Готовы занять своё место на карте деловых пространств?
        </h2>
        <p className="text-[var(--text-muted)] text-base md:text-lg leading-relaxed mb-8 max-w-2xl mx-auto">
          Найдите помещение под следующую задачу или выведите свои площади туда, где их уже ищут.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn-gold px-6 py-3 rounded-lg text-sm">
            Смотреть каталог
          </Link>
          <Link
            to="/register"
            className="px-6 py-3 rounded-lg text-sm font-medium border border-[var(--border-soft)] text-[var(--page-fg)] hover:border-[var(--accent-solid)] transition-colors"
          >
            Создать аккаунт
          </Link>
          <Link
            to="/org/new"
            className="px-6 py-3 rounded-lg text-sm font-medium text-[var(--link)] hover:opacity-80 transition-opacity"
          >
            Подключить организацию →
          </Link>
        </div>
      </section>
    </div>
  );
}
