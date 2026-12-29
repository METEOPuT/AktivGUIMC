import { NewsFeed } from '../features/news/NewsFeed';
import './NewsPage.css';

export function NewsPage() {
  return (
    <main className="public-news-page">
      <NewsFeed />
    </main>
  );
}