export default function Avatar({ emoji = '💩', size }) {
  const style = size ? { width: size, height: size, fontSize: size * 0.55 } : undefined;
  return (
    <div className="avatar" style={style}>
      {emoji}
    </div>
  );
}
