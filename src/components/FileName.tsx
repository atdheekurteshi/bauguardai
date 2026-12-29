import {Fragment} from "react";

// Lets a long file name wrap after "_", "-" or "." instead of in the middle of a word.
export default function FileName({name}: {name: string}) {
  return <>{name.split(/(?<=[_.-])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr/>}{part}</Fragment>)}</>;
}
