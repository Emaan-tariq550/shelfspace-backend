import { useEffect, useRef, useState } from "react";

function Reveal({ children, delay = 0 }) {
  const boxRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className={visible ? "reveal show" : "reveal"}
      style={{ transitionDelay: delay + "ms" }}
    >
      {children}
    </div>
  );
}

export default Reveal;