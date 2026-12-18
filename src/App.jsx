import { useEffect, useState } from 'react';
import AdminLayout from './pages/AdminLayout.jsx';
import DisplayScreen from './display/DisplayScreen.jsx';
import { Toaster } from './components/ui.jsx';

// "/display" (or "#/display" when hosted without SPA fallback) -> big screen. Everything else -> admin.
const isDisplayRoute = () => /\/display\/?$/.test(window.location.pathname) || window.location.hash === '#/display';

export default function App() {
  const [display, setDisplay] = useState(isDisplayRoute());
  useEffect(() => {
    const on = () => setDisplay(isDisplayRoute());
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('hashchange', on); };
  }, []);

  return (
    <>
      <div className="bz-bg" aria-hidden="true">
        <i className="b1" /><i className="b2" /><i className="b3" />
        <i className="b4" /><i className="b5" /><i className="b6" />
      </div>
      {display ? <DisplayScreen /> : <AdminLayout />}
      <Toaster />
    </>
  );
}
